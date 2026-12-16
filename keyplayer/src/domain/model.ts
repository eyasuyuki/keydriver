export type BrowserName = 'chromium' | 'firefox' | 'webkit';

export type LocatorStrategy =
  | 'role' | 'label' | 'text' | 'placeholder' | 'testId' | 'css' | 'xpath';

export interface LocatorSpec {
  by: LocatorStrategy;
  value: string;
  name?: string;
  exact?: boolean;
}

export interface Step {
  keyword: string;
  target?: string;
  value?: unknown;
  locator?: LocatorSpec;
  attribute?: string;
  expected?: unknown;
  matcher?: 'equals' | 'notEquals' | 'contains' | 'isNull' | 'isNotNull' | 'alwaysFail' | 'greaterThan' | 'greaterThanOrEqual' | 'lessThan' | 'lessThanOrEqual';
  options?: Record<string, unknown>;
  comment?: string;
}

export interface SectionSpec {
  name: string;
  steps: Step[];
}

export interface TestSpec {
  name: string;
  browser?: BrowserName;
  baseURL?: string;
  timeout?: number;
  outputDir?: string;
  trace?: boolean;
  video?: boolean;
  headed?: boolean;
  databaseModule?: string;
  sections: SectionSpec[];
}

export interface StepResult {
  section: string;
  index: number;
  keyword: string;
  startedAt: Date;
  durationMs: number;
  status: 'passed' | 'failed';
  message?: string;
  expected?: string;
  actual?: string;
  screenshot?: string;
}

export interface RunResult {
  name: string;
  startedAt: Date;
  durationMs: number;
  steps: StepResult[];
  passed: number;
  failed: number;
}
