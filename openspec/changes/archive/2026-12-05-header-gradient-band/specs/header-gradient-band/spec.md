# header-gradient-band Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [header-gradient-band](../../)

## Purpose

A header band can take the gradient look the boards draw.

## ADDED Requirements

### Requirement: A header band can run as a gradient

With `content.gradient: true` CnHeaderWidget SHALL paint its band as a gradient from the theme's deep primary to its
primary, framed in the deep primary, with an 18px 24px inset, a 4px gap, a 22px heading and a 15px line. It SHALL NOT do
so on the page ground, over a background image or with a `backgroundColor` of its own. Without the key the header SHALL
render as before.

#### Scenario: LpDemoKcc

- **GIVEN** the header `{ title: "Klantcontactcentrum", subtitle: "De wachtrij, de wachttijd en de kennisbank op één scherm", gradient: true }`
- **THEN** the band runs from the deep primary to the primary under a 22px heading, with no fill colour of its own
