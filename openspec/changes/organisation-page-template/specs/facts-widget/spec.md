# facts-widget Delta

## ADDED Requirements

### Requirement: A list fact can write each entry from a template

A facts field whose value is a list MAY carry `itemTemplate`, a field template filled from each entry; the entries SHALL
be joined as a list fact is. `itemPath` SHALL keep working.

#### Scenario: activity codes with their descriptions

- **GIVEN** `activityCodes: [{ code: "81301", description: "Hoveniers" }]` and `itemTemplate: "{code} {description}"`
- **THEN** the fact reads "81301 Hoveniers"
- @e2e exclude {covered by tests/components/CnFactsWidgetItemTemplate.spec.js}
