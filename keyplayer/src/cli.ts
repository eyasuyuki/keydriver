#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Command } from 'commander';
import { parse, stringify } from 'yaml';
import { PlaywrightBrowser } from './adapters/browser/playwright-browser.js';
import { PlaywrightSourceConverter } from './adapters/converter/playwright-converter.js';
import { ModuleDatabaseExecutor } from './adapters/database/module-database.js';
import { ExcelTestSpecReader } from './adapters/readers/excel-reader.js';
import { YamlTestSpecReader } from './adapters/readers/yaml-reader.js';
import { ExcelResultReporter } from './adapters/reporters/excel-reporter.js';
import { TestRunner } from './domain/runner.js';

const program = new Command();
program.name('keyplayer').description('YAML-first keyword-driven browser testing powered by Playwright').version('0.1.0');

program.command('run <file>')
  .description('Run a YAML or legacy Excel keyword test')
  .option('-c, --config <file>', 'YAML or JSON configuration file')
  .option('--browser <browser>', 'chromium, firefox, or webkit')
  .option('--headed', 'show the browser window')
  .action(async (file: string, options: { config?: string; browser?: string; headed?: boolean }) => {
    const readers = [new YamlTestSpecReader(), new ExcelTestSpecReader()];
    const reader = readers.find((candidate) => candidate.supports(file));
    if (!reader) throw new Error(`Unsupported test file: ${file}`);
    const spec = await reader.read(file);
    if (options.config) {
      const configText = await readFile(options.config, 'utf8');
      const config = options.config.endsWith('.json') ? JSON.parse(configText) : parse(configText);
      Object.assign(spec, config);
    }
    if (options.browser) {
      if (!['chromium', 'firefox', 'webkit'].includes(options.browser)) throw new Error(`Unsupported browser: ${options.browser}`);
      spec.browser = options.browser as typeof spec.browser;
    }
    const browser = new PlaywrightBrowser();
    if (options.headed) {
      // headed mode is applied through the spec option consumed by the adapter.
      spec.headed = true;
    }
    const database = spec.databaseModule ? new ModuleDatabaseExecutor(spec.databaseModule) : undefined;
    const result = await new TestRunner(browser, database).run(spec);
    const report = await new ExcelResultReporter().write(result, spec, file);
    console.log(`${result.failed ? 'FAILED' : 'PASSED'} ${result.name}: ${result.passed} passed, ${result.failed} failed`);
    console.log(`Report: ${report}`);
    if (result.failed) process.exitCode = 1;
  });

program.command('convert <file>')
  .description('Convert supported Playwright TypeScript operations to a YAML draft')
  .option('-o, --output <file>', 'output YAML path')
  .action(async (file: string, options: { output?: string }) => {
    const source = await readFile(file, 'utf8');
    const converted = new PlaywrightSourceConverter().convert(source, path.basename(file));
    const output = options.output ?? `${path.basename(file, path.extname(file))}.keyplayer.yaml`;
    await writeFile(output, converted, 'utf8');
    console.log(`Wrote conversion draft: ${output}`);
    console.log('Review the generated YAML; unsupported TypeScript logic cannot be converted automatically.');
  });

program.command('example')
  .description('Write a starter YAML test file')
  .option('-o, --output <file>', 'output path', 'keyplayer.yaml')
  .action(async ({ output }: { output: string }) => {
    const example = {
      name: 'Example search', browser: 'chromium', baseURL: 'https://www.google.com', trace: true,
      sections: [{ name: 'Search', steps: [
        { keyword: 'goto', target: '/' },
        { keyword: 'fill', locator: { by: 'role', value: 'textbox', name: 'Search' }, value: 'Playwright' },
        { keyword: 'press', locator: { by: 'role', value: 'textbox', name: 'Search' }, value: 'Enter' },
        { keyword: 'expectText', locator: { by: 'text', value: 'Playwright' }, expected: 'Playwright', matcher: 'contains' },
      ] }],
    };
    await writeFile(output, stringify(example), 'utf8');
    console.log(`Wrote ${output}`);
  });

await program.parseAsync(process.argv);
