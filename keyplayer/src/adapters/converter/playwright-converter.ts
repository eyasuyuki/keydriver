import ts from 'typescript';
import { stringify } from 'yaml';
import type { Step, LocatorSpec } from '../../domain/model.js';
import type { StepConverter } from '../../ports.js';

export class PlaywrightSourceConverter implements StepConverter {
  convert(source: string, fileName: string): string {
    const ast = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const steps: Step[] = [];
    const unsupported: string[] = [];
    const valueOf = (node: ts.Expression | undefined): unknown => {
      if (!node) return undefined;
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
      if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
      if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
      if (ts.isObjectLiteralExpression(node)) {
        return Object.fromEntries(node.properties.flatMap((property) => ts.isPropertyAssignment(property)
          ? [[property.name.getText(ast).replace(/^['"]|['"]$/g, ''), valueOf(property.initializer)]] : []));
      }
      return undefined;
    };
    const locatorOf = (node: ts.Expression): LocatorSpec | undefined => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'expect') {
        return node.arguments[0] ? locatorOf(node.arguments[0]) : undefined;
      }
      if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return undefined;
      const method = node.expression.name.text;
      const arg = String(valueOf(node.arguments[0]) ?? '');
      const opts = valueOf(node.arguments[1]) as { name?: string; exact?: boolean } | undefined;
      const strategy: Record<string, LocatorSpec['by']> = {
        locator: 'css', getByRole: 'role', getByLabel: 'label', getByText: 'text',
        getByPlaceholder: 'placeholder', getByTestId: 'testId',
      };
      if (!strategy[method]) return locatorOf(node.expression.expression);
      return { by: strategy[method], value: arg, ...(opts?.name ? { name: opts.name } : {}), ...(opts?.exact ? { exact: true } : {}) };
    };
    const addCall = (call: ts.CallExpression): void => {
      if (!ts.isPropertyAccessExpression(call.expression)) return;
      const method = call.expression.name.text;
      const receiver = call.expression.expression;
      const arg0 = String(valueOf(call.arguments[0]) ?? '');
      if (method === 'goto') steps.push({ keyword: 'goto', target: arg0 });
      else if (['click', 'fill', 'clear', 'selectOption', 'check', 'uncheck', 'press', 'hover', 'focus', 'setInputFiles'].includes(method)) {
        const names: Record<string, string> = { setInputFiles: 'uploadFile' };
        steps.push({ keyword: names[method] ?? method, locator: locatorOf(receiver), ...(call.arguments[0] ? { value: valueOf(call.arguments[0]) } : {}) });
      } else if (['toBeVisible', 'toBeHidden', 'toBeEnabled', 'toBeChecked', 'toHaveText', 'toContainText', 'toHaveValue', 'toHaveURL'].includes(method)) {
        const matcherMap: Record<string, string> = { toBeVisible: 'expectVisible', toBeHidden: 'expectHidden', toBeEnabled: 'expectEnabled', toBeChecked: 'expectChecked', toHaveText: 'expectText', toContainText: 'expectText', toHaveValue: 'expectValue', toHaveURL: 'expectUrl' };
        const previous = call.expression.expression;
        const locator = locatorOf(previous);
        const keyword = matcherMap[method]!;
        steps.push({ keyword, ...(locator ? { locator } : {}), expected: valueOf(call.arguments[0]), ...(method === 'toHaveValue' ? { attribute: 'value' } : {}), ...(method === 'toContainText' ? { matcher: 'contains' as const } : {}) });
      } else if (method === 'expect') {
        return;
      } else if (['locator', 'getByRole', 'getByLabel', 'getByText', 'getByPlaceholder', 'getByTestId'].includes(method)) {
        return;
      } else if (!['describe', 'it', 'test', 'toHaveTitle'].includes(method)) {
        const text = call.getText(ast).split('\n')[0]!;
        if (/page\.|locator|expect\(/.test(text)) unsupported.push(text.trim());
      }
    };
    const visit = (node: ts.Node): void => { if (ts.isCallExpression(node)) addCall(node); ts.forEachChild(node, visit); };
    visit(ast);
    return stringify({
      name: fileName.replace(/\.[^.]+$/, ''),
      browser: 'chromium',
      sections: [{ name: 'Converted', steps }],
      ...(unsupported.length ? { conversionNotes: [...new Set(unsupported)] } : {}),
    });
  }
}
