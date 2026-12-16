# Locators

Use Playwright's user-facing locator strategies first. Locators are resolved when a step runs and Playwright waits for the action's preconditions.

| `by` | Example | API behavior |
| --- | --- | --- |
| `role` | `{ by: role, value: button, name: Save }` | `getByRole(value, { name })` |
| `label` | `{ by: label, value: Email }` | `getByLabel(value)` |
| `text` | `{ by: text, value: Order complete }` | `getByText(value)` |
| `placeholder` | `{ by: placeholder, value: Search }` | `getByPlaceholder(value)` |
| `testId` | `{ by: testId, value: save-button }` | `getByTestId(value)` |
| `css` | `{ by: css, value: '[data-test="save"]' }` | `locator(value)` |
| `xpath` | `{ by: xpath, value: '//button' }` | `locator('xpath=...')` |

For role locators, `name` is the accessible name and `exact` controls exact matching. Example:

```yaml
locator:
  by: role
  value: textbox
  name: Email address
  exact: true
```

Legacy Excel selectors such as `id[save]`, `name[email]`, and `xpath[//button]` are converted by the Excel adapter. New YAML should use the structured form above.
