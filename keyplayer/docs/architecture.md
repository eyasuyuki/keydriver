# Architecture

KeyPlayer separates the test model and execution policy from browser, file, report, and database libraries. The CLI is the composition root: it chooses concrete adapters and injects them into the runner.

```mermaid
flowchart LR
  CLI --> Runner
  Runner --> BrowserPort[BrowserAutomation]
  Runner --> DatabasePort[DatabaseExecutor]
  CLI --> ReaderPort[TestSpecReader]
  CLI --> ReporterPort[ResultReporter]
  BrowserPort -. implemented by .-> PW[Playwright adapter]
  ReaderPort -. implemented by .-> YAML[YAML adapter]
  ReaderPort -. implemented by .-> XLSX[ExcelJS adapter]
  ReporterPort -. implemented by .-> XLSXOut[Excel report adapter]
  DatabasePort -. implemented by .-> DBModule[User database module]
```

## Dependency direction

- The runner depends on small ports, not on Playwright, ExcelJS, YAML, or a database vendor.
- Adapters depend inward on the domain model and implement the ports.
- The CLI wires adapters together. Replacing Playwright or adding a reader does not require changing the runner.
- Database support loads a user-selected module through a port so the core has no fixed SQL client dependency.

This supports dependency inversion and single responsibility. The interfaces stay narrow: browser execution, input reading, reporting, and database execution are separate contracts.

## Extension contracts

- `BrowserAutomation`: start, execute one browser step, capture a failure, and finish.
- `TestSpecReader`: identify a supported file extension and produce the common test model.
- `ResultReporter`: persist a run result.
- `DatabaseExecutor`: run a SQL operation for the supplied connection string.

The TypeScript source converter is another adapter to the common YAML format; it is intentionally best-effort and emits drafts for review.
