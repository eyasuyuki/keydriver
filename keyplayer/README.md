# KeyPlayer

KeyPlayer is the TypeScript successor to Keydriver: a YAML-first keyword runner built on Playwright. It keeps browser automation, test definitions, configuration, and reporting behind replaceable ports so the domain runner does not depend directly on Playwright or a spreadsheet package.

## Install

After the package is published to npm:

```sh
npm install -g @javaopen/keyplayer
keyplayer --help
```

Or run it in a project without a global install:

```sh
npx @javaopen/keyplayer run samples/google-search.yaml
```

Install the Playwright browser binaries once for the installed Playwright version:

```sh
npx playwright install chromium
```

KeyPlayer requires Node.js 22 or newer. Playwright uses version-matched browser binaries; update those when upgrading KeyPlayer. See [browser installation](https://playwright.dev/docs/browsers).

## Run a test

```sh
keyplayer run samples/google-search.yaml
keyplayer run tests/checkout.xlsx --browser chromium
keyplayer convert tests/example.spec.ts --output tests/example.yaml
```

YAML is the recommended authoring format. Existing `.xlsx` keyword workbooks can be read during migration. Run results are written as an Excel workbook under `keyplayer-results/`; screenshots and traces are stored there too.

## Design

- The domain runner depends on `BrowserAutomation`, `TestSpecReader`, `ResultReporter`, and `DatabaseExecutor` ports.
- Playwright, YAML, ExcelJS, and database modules are adapters at the edge.
- Database support is opt-in through a small user-selected module implementing `execute(connection, sql)`.
- `convert` creates a reviewable YAML draft from common Playwright calls. It does not promise to translate arbitrary TypeScript logic.

Read the [architecture](docs/architecture.md), [file format](docs/file-format.md), [keywords](docs/keywords.md), [configuration](docs/configuration.md), [locator guide](docs/locators.md), and [converter notes](docs/converter.md).

## Build from source

```sh
npm install
npm run build
node dist/cli.js run samples/google-search.yaml
```
