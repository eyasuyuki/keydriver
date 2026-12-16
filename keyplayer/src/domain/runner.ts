import type { RunResult, SectionSpec, Step, StepResult, TestSpec } from './model.js';
import type { BrowserAutomation, DatabaseExecutor } from '../ports.js';

export class TestRunner {
  constructor(private readonly browser: BrowserAutomation, private readonly database?: DatabaseExecutor) {}

  async run(spec: TestSpec): Promise<RunResult> {
    const startedAt = new Date();
    const results: StepResult[] = [];
    const sections = new Map(spec.sections.map((section) => [section.name, section]));
    const completed = new Set<string>();
    const active = new Set<string>();
    await this.browser.start(spec);
    try {
      for (const section of spec.sections) {
        if (completed.has(section.name)) continue;
        if (!await this.executeSection(section, [], sections, completed, active, results)) break;
      }
    } finally {
      await this.browser.finish();
    }
    return {
      name: spec.name,
      startedAt,
      durationMs: Date.now() - startedAt.getTime(),
      steps: results,
      passed: results.filter((step) => step.status === 'passed').length,
      failed: results.filter((step) => step.status === 'failed').length,
    };
  }

  private async executeSection(section: SectionSpec, parents: string[], sections: Map<string, SectionSpec>,
    completed: Set<string>, active: Set<string>, results: StepResult[]): Promise<boolean> {
    if (completed.has(section.name)) return true;
    if (active.has(section.name)) {
      results.push(this.result(section.name, 0, 'runSection', new Date(), 'failed', new Error(`Section cycle: ${[...parents, section.name].join(' -> ')}`)));
      return false;
    }
    active.add(section.name);
    for (let i = 0; i < section.steps.length; i += 1) {
      const step = section.steps[i]!;
      const stepStart = new Date();
      try {
        if (step.keyword === 'runSection') {
          const target = String(step.target ?? step.value ?? '');
          const nested = sections.get(target);
          if (!nested) throw new Error(`Section not found: ${target}`);
          if (!await this.executeSection(nested, [...parents, section.name], sections, completed, active, results)) {
            active.delete(section.name);
            results.push(this.result(section.name, i + 1, step.keyword, stepStart, 'failed', new Error(`Section failed: ${target}`)));
            return false;
          }
        } else if (step.keyword === 'dbExecute' || step.keyword === 'expectDatabase') {
          await this.executeDatabase(step);
        } else {
          await this.browser.execute(step, section.name, i + 1);
        }
        results.push(this.result(section.name, i + 1, step.keyword, stepStart, 'passed'));
      } catch (error) {
        const screenshot = await this.browser.captureFailure(section.name, i + 1).catch(() => undefined);
        results.push(this.result(section.name, i + 1, step.keyword, stepStart, 'failed', error, screenshot));
        active.delete(section.name);
        return false;
      }
    }
    active.delete(section.name);
    completed.add(section.name);
    return true;
  }

  private async executeDatabase(step: Step): Promise<void> {
    if (!this.database) throw new Error('Database keyword requires a configured database adapter.');
    const connection = String(step.options?.connection ?? '');
    const sql = String(step.target ?? step.value ?? '');
    const rows = await this.database.execute(connection, sql);
    if (step.keyword !== 'expectDatabase') return;
    if (!rows.length) throw new Error('Database query returned no rows.');
    const actual = String(Object.values(rows[0] as Record<string, unknown>)[0] ?? '');
    const expected = String(step.expected ?? '');
    const matches = step.matcher === 'contains' ? actual.includes(expected)
      : step.matcher === 'notEquals' ? actual !== expected : actual === expected;
    if (!matches) throw new Error(`Database assertion failed: expected ${expected}, got ${actual}`);
  }

  private result(section: string, index: number, keyword: string, startedAt: Date,
    status: StepResult['status'], error?: unknown, screenshot?: string): StepResult {
    return {
      section, index, keyword, startedAt, durationMs: Date.now() - startedAt.getTime(), status,
      ...(error === undefined ? {} : { message: error instanceof Error ? error.message : String(error) }),
      ...(screenshot === undefined ? {} : { screenshot }),
    };
  }
}
