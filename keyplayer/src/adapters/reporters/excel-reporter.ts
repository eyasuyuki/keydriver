import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import ExcelJS from 'exceljs';
import type { RunResult, TestSpec } from '../../domain/model.js';
import type { ResultReporter } from '../../ports.js';

export class ExcelResultReporter implements ResultReporter {
  async write(result: RunResult, spec: TestSpec, sourcePath: string): Promise<string> {
    const outputDir = spec.outputDir ?? 'keyplayer-results';
    await mkdir(outputDir, { recursive: true });
    const output = path.join(outputDir, `${path.basename(sourcePath, path.extname(sourcePath))}-result.xlsx`);
    const workbook = new ExcelJS.Workbook();
    const summary = workbook.addWorksheet('Summary');
    summary.addRows([
      ['Test file', path.basename(sourcePath)], ['Test name', result.name], ['Start time', result.startedAt],
      ['Duration (ms)', result.durationMs], ['Expected steps', result.steps.length], ['Passed', result.passed],
      ['Failed', result.failed], ['Status', result.failed === 0 ? 'Passed' : 'Failed'],
    ]);
    summary.getColumn(1).width = 24;
    summary.getColumn(2).width = 48;
    const details = workbook.addWorksheet('Step Results');
    details.columns = [
      { header: 'Section', key: 'section', width: 24 }, { header: 'Step', key: 'index', width: 10 },
      { header: 'Keyword', key: 'keyword', width: 20 }, { header: 'Status', key: 'status', width: 12 },
      { header: 'Duration (ms)', key: 'durationMs', width: 16 }, { header: 'Message', key: 'message', width: 70 },
      { header: 'Screenshot', key: 'screenshot', width: 48 },
    ];
    details.addRows(result.steps);
    details.getRow(1).font = { bold: true };
    await workbook.xlsx.writeFile(output);
    return output;
  }
}
