# widget-css-vars Specification

## Purpose

TBD - created by archiving change widget-css-vars. Update Purpose after archive.

## Requirements

### Requirement: A widget sets its own widget custom properties

CnWidgetWrapper SHALL set each entry of `styleConfig.cssVars` whose name
matches `--cn-widget-[a-z0-9-]+` and whose value is a non-empty string or a
number as a custom property on its root element. It SHALL ignore any other
name, any object or array value, and any value containing `url(`,
`expression(`, `;`, `{` or `}`. Without `cssVars` the root style SHALL be
what it is today.

#### Scenario: One widget gets a red accent

- **GIVEN** `styleConfig: { cssVars: { '--cn-widget-accent-color': 'var(--color-error)' } }`
- **WHEN** the widget renders
- **THEN** its root element carries `--cn-widget-accent-color: var(--color-error)`

#### Scenario: A foreign name or a resource is dropped

- **GIVEN** `cssVars: { color: 'red', '--cn-widget-z': 'url(https://example.com/a.png)' }`
- **WHEN** the widget renders
- **THEN** neither is set on the root element
