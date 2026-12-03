## MODIFIED Requirements

### Requirement: A placement sets custom properties on its one widget
`CnWidgetWrapper` MUST set every `styleConfig.cssVars` entry whose name matches `--cn-[a-z0-9-]+` and whose value is
a non-empty string or number without `url(`, `expression(`, `;` or braces, on its own element, and MUST drop every
other entry.

#### Scenario: a links widget's badge colour set by its placement
- GIVEN a placement with `styleConfig.cssVars` `{ "--cn-links-widget-badge-background": "var(--color-warning)" }`
- WHEN the widget renders
- THEN the wrapper element carries `--cn-links-widget-badge-background: var(--color-warning)`

#### Scenario: a Nextcloud variable is not a widget hook
- GIVEN a placement with `styleConfig.cssVars` `{ "--color-primary-element": "red" }`
- WHEN the widget renders
- THEN the wrapper element does not set `--color-primary-element`
