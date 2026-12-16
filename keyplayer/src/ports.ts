import type { RunResult, SectionSpec, Step, TestSpec } from './domain/model.js';

export interface TestSpecReader {
  supports(filePath: string): boolean;
  read(filePath: string): Promise<TestSpec>;
}

export interface BrowserAutomation {
  start(spec: TestSpec): Promise<void>;
  execute(step: Step, section: string, index: number): Promise<void>;
  finish(): Promise<void>;
  captureFailure(section: string, index: number): Promise<string | undefined>;
}

export interface ResultReporter {
  write(result: RunResult, spec: TestSpec, sourcePath: string): Promise<string>;
}

export interface DatabaseExecutor {
  execute(connection: string, sql: string): Promise<unknown[]>;
}

export interface StepConverter {
  convert(source: string, fileName: string): string;
}

export interface SectionLookup {
  get(name: string): SectionSpec | undefined;
}
