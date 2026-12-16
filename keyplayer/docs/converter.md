# Converting Playwright tests

`keyplayer convert <file.spec.ts> --output <test.yaml>` produces a YAML draft from common Playwright calls, including `page.goto`, locator actions (`click`, `fill`, `check`, `press`, and similar), and web-first assertions (`toBeVisible`, `toContainText`, `toHaveValue`, and `toHaveURL`).

```sh
keyplayer convert tests/login.spec.ts --output tests/login.yaml
```

The converter reads TypeScript syntax; it is not an interpreter. Variables, loops, branching, helper functions, fixtures, computed locators, custom assertions, API requests, and setup/teardown logic may not have a direct keyword equivalent. Review every generated file and manually express unsupported behavior. Keep the original Playwright test until the converted case has been reviewed and run.
