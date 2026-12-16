import path from 'node:path';
import ExcelJS from 'exceljs';
import type { SectionSpec, Step, TestSpec } from '../../domain/model.js';
import type { TestSpecReader } from '../../ports.js';

const normalize = (value: unknown): string => String(value ?? '').trim();
const columnAliases: Record<string, string[]> = {
  number: ['no', 'number', '番号'], keyword: ['keyword', 'アクション'], target: ['target', '対象'],
  argument: ['argument', '引数'], comment: ['comment', '備考'], object: ['object'], option: ['option'],
};

function locatorFrom(raw: string): Step['locator'] {
  const match = /^(id|name|css|sss|xpath|text|role|label|placeholder|testId)\[(.*)\]$/s.exec(raw);
  if (!match) return undefined;
  const [, key, rawValue] = match;
  const value = ['id', 'name'].includes(key!) ? rawValue!.replace(/#(displayed|enabled|selected|value|innerText|textContent)$/, '') : rawValue;
  const strategies: Record<string, NonNullable<Step['locator']>['by']> = {
    id: 'css', name: 'css', css: 'css', sss: 'css', xpath: 'xpath', text: 'text', role: 'role', label: 'label',
    placeholder: 'placeholder', testId: 'testId',
  };
  const cssValue = key === 'id' ? `#${value!.replace(/([^a-zA-Z0-9_-])/g, '\\$1')}`
    : key === 'name' ? `[name="${value!.replaceAll('"', '\\"')}"]` : value!;
  return { by: strategies[key!]!, value: key === 'id' || key === 'name' ? cssValue : value! };
}

function oldStep(row: Record<string, string>): Step | undefined {
  const keyword = row.keyword.toLowerCase();
  const target = row.target;
  const value = row.argument;
  const object = locatorFrom(row.object);
  const map: Record<string, string> = {
    open: 'goto', click: 'click', clkc: 'click', input: 'fill', clear: 'clear', select: 'selectOption', capture: 'screenshot',
    accept: 'acceptDialog', dismiss: 'dismissDialog', upload: 'uploadFile', switch: 'switchPage',
  };
  if (keyword === 'assert') {
    const expected = /^(is|isNot|contains|isNull|isNotNull|greaterThan|greaterThanEqual|lessThan|lessThanEqual|fail)\[(.*)\]$/.exec(value);
    const attr = /#([^\]]+)\]$/.exec(row.object)?.[1];
    if (/^sql\[/.test(row.object) || /^sql\[/.test(row.target) || /^url\[/.test(row.option)) {
      const connection = row.option.replace(/^url\[(.*)\]$/, '$1') || row.object.replace(/^sql\[(.*)\]$/, '$1');
      return { keyword: 'expectDatabase', target: row.target.replace(/^sql\[(.*)\]$/, '$1'), expected: expected?.[2] ?? value,
        options: { connection }, matcher: 'equals', comment: row.comment };
    }
    const matchers: Record<string, NonNullable<Step['matcher']>> = {
      isNot: 'notEquals', contains: 'contains', isNull: 'isNull', isNotNull: 'isNotNull', fail: 'alwaysFail',
      greaterThan: 'greaterThan', greaterThanEqual: 'greaterThanOrEqual', lessThan: 'lessThan', lessThanEqual: 'lessThanOrEqual',
    };
    const matcher = matchers[expected?.[1] ?? ''] ?? 'equals';
    return { keyword: 'expectValue', locator: object, attribute: attr ?? 'textContent', expected: expected?.[2] ?? value,
      matcher, comment: row.comment };
  }
  if (keyword === '_directive') {
    const section = /^sheet\[(.*)\]$/.exec(row.object)?.[1] ?? /^sheet\[(.*)\]$/.exec(row.argument)?.[1] ?? row.argument;
    return section ? { keyword: 'runSection', target: section, comment: row.comment } : undefined;
  }
  if (keyword === '') return undefined;
  const normalized = map[keyword] ?? keyword;
  if (keyword === 'execute') {
    const connection = row.option.replace(/^url\[(.*)\]$/, '$1') || row.object.replace(/^sql\[(.*)\]$/, '$1');
    return { keyword: 'dbExecute', target: target.replace(/^sql\[(.*)\]$/, '$1'), options: { connection }, comment: row.comment };
  }
  const step: Step = { keyword: normalized, comment: row.comment };
  if (object) step.locator = object;
  if (target) step.target = target.replace(/^(url|text)\[(.*)\]$/, '$2');
  if (value) step.value = value.replace(/^(text|url)\[(.*)\]$/, '$2');
  if (normalized === 'screenshot' && value.toLowerCase() === 'fullscreen') step.value = 'fullPage';
  const rect = /^rect\[(-?\d+):(-?\d+):(\d+):(\d+)\]$/.exec(row.object);
  if (normalized === 'screenshot' && rect) {
    step.options = { clip: { x: Number(rect[1]), y: Number(rect[2]), width: Number(rect[3]), height: Number(rect[4]) } };
  }
  if (normalized === 'screenshot' && row.object) step.target = row.object.replace(/^text\[(.*)\]$/, '$1');
  return step;
}

export class ExcelTestSpecReader implements TestSpecReader {
  supports(filePath: string): boolean { return path.extname(filePath).toLowerCase() === '.xlsx'; }

  async read(filePath: string): Promise<TestSpec> {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filePath);
    const sections: SectionSpec[] = [];
    workbook.worksheets.forEach((sheet) => {
      let headerRow = 0;
      const indexes = new Map<string, number>();
      for (let candidate = 1; candidate <= Math.min(sheet.rowCount, 20) && !headerRow; candidate += 1) {
        const found = new Map<string, number>();
        sheet.getRow(candidate).eachCell((cell, column) => {
          const title = normalize(cell.value).toLowerCase();
          for (const [key, aliases] of Object.entries(columnAliases)) if (aliases.includes(title)) found.set(key, column);
        });
        if (found.has('keyword') && (found.has('target') || found.has('object'))) { headerRow = candidate; found.forEach((v, k) => indexes.set(k, v)); }
      }
      if (!headerRow) return;
      const steps: Step[] = [];
      for (let rowNo = headerRow + 1; rowNo <= sheet.rowCount; rowNo += 1) {
        const row = sheet.getRow(rowNo);
        const record: Record<string, string> = {};
        for (const [key, column] of indexes) record[key] = normalize(row.getCell(column).text);
        if (!record.keyword) continue;
        const step = oldStep({ number: '', keyword: record.keyword, target: record.target ?? '', argument: record.argument ?? '',
          comment: record.comment ?? '', object: record.object ?? '', option: record.option ?? '' });
        if (step) steps.push(step);
      }
      if (steps.length) sections.push({ name: sheet.name, steps });
    });
    if (!sections.length) throw new Error('Workbook has no keyword rows.');
    return { name: path.basename(filePath, path.extname(filePath)), sections };
  }
}
