# Keywords

Keywords describe intent and use Playwright's locator model. Prefer semantic locators such as role, label, and text; use CSS or XPath when the page does not expose a useful semantic locator.

| Keyword | Required fields | Behavior |
| --- | --- | --- |
| `goto` | `target` | Navigate to a URL; relative paths use `baseURL` |
| `click` | `locator` | Click an element |
| `fill` | `locator`, `value` | Replace an input's value |
| `clear` | `locator` | Clear an input |
| `selectOption` | `locator`, `value` | Select an option by value or label |
| `check`, `uncheck` | `locator` | Set a checkbox state |
| `press` | `locator`, `value` | Send a keyboard key or key chord |
| `hover`, `focus` | `locator` | Move focus or pointer to an element |
| `expectVisible`, `expectHidden`, `expectEnabled`, `expectChecked` | `locator` | Wait for and assert element state |
| `expectText` | `locator`, `expected` | Assert text; use `matcher: contains` for partial text |
| `expectValue` | `locator`, `expected` | Assert input value or an attribute |
| `expectUrl` | `expected` or `target` | Assert the current page URL |
| `screenshot` | optional `locator` | Capture a page or element; `value: fullPage` captures the full page |
| `uploadFile` | `locator`, `value` | Set a file input from a local path |
| `acceptDialog`, `dismissDialog` | optional `value` | Accept/dismiss the next browser dialog; `value` is prompt text |
| `switchPage` | — | Switch to the next page opened by the current context |
| `waitFor` | `options.milliseconds` | Explicit delay; prefer web-first assertions when possible |
| `runSection` | `target` | Run a named section inline |
| `dbExecute` | `target`, `options.connection` | Execute SQL through a configured database module |
| `expectDatabase` | `target`, `expected`, `options.connection` | Compare the first cell of the first query row |

## Examples

```yaml
- keyword: click
  locator: { by: role, value: button, name: Continue }
- keyword: expectText
  locator: { by: role, value: heading, name: Confirmation }
  expected: Order complete
  matcher: contains
```

Legacy Excel keywords are translated by the workbook reader. The current vocabulary intentionally uses explicit actions (`fill`, `check`) and assertions (`expectVisible`, `expectText`) rather than the older Selenium-oriented `input` and overloaded `assert` forms.
