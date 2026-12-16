# Test file format

YAML is the primary format. A file has a name, optional run settings, and ordered sections. Each section contains ordered steps.

```yaml
name: Search
browser: chromium
baseURL: https://www.google.com
timeout: 10000
trace: true
outputDir: keyplayer-results
sections:
  - name: Search for a term
    steps:
      - keyword: goto
        target: /
      - keyword: fill
        locator: { by: css, value: 'input[name="q"]' }
        value: Playwright
      - keyword: press
        locator: { by: css, value: 'input[name="q"]' }
        value: Enter
      - keyword: expectText
        locator: { by: text, value: Playwright }
        expected: Playwright
        matcher: contains
```

## Top-level fields

| Field | Required | Meaning |
| --- | --- | --- |
| `name` | yes | Display name for this run |
| `sections` | yes | Ordered list of named step groups |
| `browser` | no | `chromium` (default), `firefox`, or `webkit` |
| `baseURL` | no | Base URL for relative `goto` targets |
| `timeout` | no | Intended default action/assertion timeout in milliseconds |
| `outputDir` | no | Report, screenshot, and trace directory |
| `trace` | no | Save a Playwright trace when enabled |
| `video` | no | Record browser context video |
| `databaseModule` | no | Module implementing the database port |

## Step fields

Every step requires `keyword`. Common fields are `locator`, `target`, `value`, `expected`, `matcher`, `attribute`, `options`, and `comment`. A locator is a structured Playwright locator rather than a Selenium-style tag string:

```yaml
locator:
  by: role
  value: button
  name: Save
  exact: true
```

`runSection` invokes another named section once in place. Keep section names unique. Assertions and actions use Playwright locators, which auto-wait for the relevant element state.

## Excel compatibility

The reader accepts `.xlsx` files with a header row containing the keyword/action column and target or object column. It recognizes the old English and Japanese headings and scans the first twenty rows for the header. Each worksheet with a recognized header becomes a section. Legacy `open`, `input`, `select`, `assert`, and related rows are adapted to the current keyword model. YAML is recommended for new tests; see [keywords](keywords.md) for the current vocabulary.
