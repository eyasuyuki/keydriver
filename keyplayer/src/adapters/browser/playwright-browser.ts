import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit, type Browser, type BrowserContext, type Dialog, type Locator, type Page } from '@playwright/test';
import { expect } from '@playwright/test';
import type { LocatorSpec, TestSpec, Step } from '../../domain/model.js';
import type { BrowserAutomation } from '../../ports.js';

export class PlaywrightBrowser implements BrowserAutomation {
  private browser?: Browser;
  private context?: BrowserContext;
  private page?: Page;
  private nextPage?: Promise<Page>;
  private pendingDialog?: Dialog;
  private outputDir = 'keyplayer-results';

  async start(spec: TestSpec): Promise<void> {
    this.outputDir = spec.outputDir ?? 'keyplayer-results';
    await mkdir(this.outputDir, { recursive: true });
    const type = ({ chromium, firefox, webkit })[spec.browser ?? 'chromium'];
    this.browser = await type.launch({ headless: !spec.headed });
    this.context = await this.browser.newContext({ baseURL: spec.baseURL, recordVideo: spec.video ? { dir: this.outputDir } : undefined });
    this.page = await this.context.newPage();
    if (spec.timeout !== undefined) this.page.setDefaultTimeout(spec.timeout);
    this.page.on('dialog', (dialog) => { this.pendingDialog = dialog; });
    this.nextPage = new Promise((resolve) => this.context!.once('page', resolve));
    if (spec.trace) await this.context.tracing.start({ screenshots: true, snapshots: true, sources: true });
  }

  async execute(step: Step, section: string, index: number): Promise<void> {
    const page = this.requirePage();
    const locator = step.locator ? this.locator(page, step.locator) : undefined;
    const value = step.value === undefined ? '' : String(step.value);
    switch (step.keyword) {
      case 'goto': await page.goto(step.target ?? value); break;
      case 'click': await this.required(locator, step.keyword).click(); break;
      case 'fill': await this.required(locator, step.keyword).fill(value); break;
      case 'clear': await this.required(locator, step.keyword).clear(); break;
      case 'selectOption': await this.required(locator, step.keyword).selectOption(value); break;
      case 'check': await this.required(locator, step.keyword).check(); break;
      case 'uncheck': await this.required(locator, step.keyword).uncheck(); break;
      case 'press': await this.required(locator, step.keyword).press(value); break;
      case 'hover': await this.required(locator, step.keyword).hover(); break;
      case 'focus': await this.required(locator, step.keyword).focus(); break;
      case 'expectVisible': await expect(this.required(locator, step.keyword)).toBeVisible(); break;
      case 'expectHidden': await expect(this.required(locator, step.keyword)).toBeHidden(); break;
      case 'expectEnabled': await expect(this.required(locator, step.keyword)).toBeEnabled(); break;
      case 'expectChecked': await expect(this.required(locator, step.keyword)).toBeChecked(); break;
      case 'expectText': {
        const target = this.required(locator, step.keyword);
        const expected = String(step.expected ?? value);
        if (step.matcher === 'contains') await expect(target).toContainText(expected);
        else await expect(target).toHaveText(expected);
        break;
      }
      case 'expectValue': await this.expectValue(this.required(locator, step.keyword), step); break;
      case 'expectUrl': await expect(page).toHaveURL(String(step.expected ?? step.target ?? value)); break;
      case 'acceptDialog': await this.resolveDialog(true, value); break;
      case 'dismissDialog': await this.resolveDialog(false); break;
      case 'uploadFile': {
        const file = value.startsWith('file:') ? fileURLToPath(new URL(value)) : path.resolve(value);
        await this.required(locator, step.keyword).setInputFiles(file);
        break;
      }
      case 'screenshot': {
        const file = path.join(this.outputDir, `${section}-${index}.png`);
        if (locator) await locator.screenshot({ path: file });
        else await page.screenshot({ path: file, fullPage: value === 'fullPage', clip: step.options?.clip as { x: number; y: number; width: number; height: number } | undefined });
        break;
      }
      case 'switchPage': this.page = await this.nextPage; this.nextPage = new Promise((resolve) => this.context!.once('page', resolve)); break;
      case 'waitFor': await page.waitForTimeout(Number(step.options?.milliseconds ?? step.options?.timeout ?? 1000)); break;
      case 'runSection': break;
      default: throw new Error(`Unknown keyword: ${step.keyword}`);
    }
  }

  async finish(): Promise<void> {
    if (this.context && this.browser) {
      if (this.context.pages().length && this.page) {
        try { await this.context.tracing.stop({ path: path.join(this.outputDir, 'trace.zip') }); } catch { /* tracing may not be enabled */ }
      }
      await this.context.close();
      await this.browser.close();
    }
    this.page = undefined; this.context = undefined; this.browser = undefined;
  }

  async captureFailure(section: string, index: number): Promise<string | undefined> {
    if (!this.page) return undefined;
    const file = path.join(this.outputDir, `${section}-${index}-error.png`);
    await this.page.screenshot({ path: file, fullPage: true }).catch(() => undefined);
    return file;
  }

  private locator(page: Page, spec: LocatorSpec): Locator {
    switch (spec.by) {
      case 'role': return page.getByRole(spec.value as never, { name: spec.name, exact: spec.exact });
      case 'label': return page.getByLabel(spec.value, { exact: spec.exact });
      case 'text': return page.getByText(spec.value, { exact: spec.exact });
      case 'placeholder': return page.getByPlaceholder(spec.value, { exact: spec.exact });
      case 'testId': return page.getByTestId(spec.value);
      case 'xpath': return page.locator(`xpath=${spec.value}`);
      default: return page.locator(spec.value);
    }
  }

  private required(locator: Locator | undefined, keyword: string): Locator {
    if (!locator) throw new Error(`${keyword} requires locator.`);
    return locator;
  }

  private requirePage(): Page { if (!this.page) throw new Error('Browser session has not started.'); return this.page; }

  private async resolveDialog(accept: boolean, promptText?: string): Promise<void> {
    const dialog = this.pendingDialog;
    if (!dialog) throw new Error('No dialog is waiting.');
    this.pendingDialog = undefined;
    if (accept) await dialog.accept(promptText); else await dialog.dismiss();
  }

  private async expectValue(locator: Locator, step: Step): Promise<void> {
    const matcher = step.matcher ?? 'equals';
    const expected = String(step.expected ?? step.value ?? '');
    const attribute = step.attribute;
    const value = async (): Promise<string> => {
      if (attribute === 'value') return locator.inputValue();
      if (attribute === 'textContent' || attribute === 'innerText') return (await locator.textContent()) ?? '';
      if (attribute === 'displayed' || attribute === 'isVisible') return String(await locator.isVisible());
      if (attribute === 'enabled' || attribute === 'isEnabled') return String(await locator.isEnabled());
      if (attribute === 'selected' || attribute === 'isChecked') return String(await locator.isChecked());
      return (await locator.getAttribute(attribute ?? 'textContent')) ?? '';
    };
    await expect.poll(async () => {
      const actual = await value();
      if (matcher === 'contains') return actual.includes(expected);
      if (matcher === 'notEquals') return actual !== expected;
      if (matcher === 'isNull') return actual === '';
      if (matcher === 'isNotNull') return actual !== '';
      if (matcher === 'alwaysFail') return false;
      if (['greaterThan', 'greaterThanOrEqual', 'lessThan', 'lessThanOrEqual'].includes(matcher)) {
        const a = Number(actual); const b = Number(expected);
        if (Number.isNaN(a) || Number.isNaN(b)) return false;
        if (matcher === 'greaterThan') return a > b;
        if (matcher === 'greaterThanOrEqual') return a >= b;
        if (matcher === 'lessThan') return a < b;
        return a <= b;
      }
      return actual === expected;
    }).toBe(true);
  }
}
