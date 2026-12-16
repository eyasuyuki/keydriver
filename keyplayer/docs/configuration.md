# Configuration

Run configuration can be stored alongside a test in YAML, or supplied with `--config`. Command-line options override file values. YAML and JSON config files are supported.

```yaml
browser: webkit
baseURL: https://example.test
timeout: 15000
trace: true
video: false
outputDir: artifacts
databaseModule: ./adapters/postgres-keyplayer.js
```

| Setting | Default | Notes |
| --- | --- | --- |
| `browser` | `chromium` | `chromium`, `firefox`, or `webkit` |
| `baseURL` | none | Used for relative `goto` targets |
| `timeout` | Playwright default | Default action and assertion timeout in milliseconds |
| `outputDir` | `keyplayer-results` | Reports, screenshots, traces, and video output |
| `trace` | `false` | Writes `trace.zip` after execution |
| `video` | `false` | Records a video for the browser context |
| `headed` | `false` | Show the browser window; can be set with `--headed` |
| `databaseModule` | none | Optional module implementing `execute(connection, sql)` |

Install the browser binary for the browser family you select, for example `npx playwright install webkit`. Playwright browser versions are tied to the installed Playwright version.

## Database adapter contract

Database access is optional. A configured module exports an `execute` function that returns result rows:

```js
export async function execute(connection, sql) {
  // Create/use a connection with your preferred driver and return rows.
  return [];
}
```

The adapter contract keeps vendor drivers out of the KeyPlayer core. Treat connection strings and credentials as secrets; do not commit them into test YAML.
