import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'yaml';
import type { TestSpec } from '../../domain/model.js';
import type { TestSpecReader } from '../../ports.js';

export class YamlTestSpecReader implements TestSpecReader {
  supports(filePath: string): boolean { return ['.yaml', '.yml'].includes(path.extname(filePath).toLowerCase()); }

  async read(filePath: string): Promise<TestSpec> {
    const document: unknown = parse(await readFile(filePath, 'utf8'));
    if (!document || typeof document !== 'object') throw new Error('YAML root must be a mapping.');
    const spec = document as Partial<TestSpec>;
    if (!spec.name || !Array.isArray(spec.sections)) throw new Error('Test file requires name and sections.');
    for (const section of spec.sections) {
      if (!section.name || !Array.isArray(section.steps)) throw new Error('Each section requires name and steps.');
      for (const [index, step] of section.steps.entries()) {
        if (!step || typeof step.keyword !== 'string') throw new Error(`${section.name}.steps[${index}] requires keyword.`);
      }
    }
    return spec as TestSpec;
  }
}
