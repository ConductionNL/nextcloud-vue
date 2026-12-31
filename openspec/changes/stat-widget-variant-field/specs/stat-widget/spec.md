## ADDED Requirements

### Requirement: A stat widget takes its colour from a field of its data

`CnStatWidget` SHALL accept `content.variantField`, a dot-path into the endpoint payload, and an optional `content.variantMap`. The variant the field names (after mapping) SHALL colour the tile. A value that is not a known variant SHALL be ignored so the tile falls back to `variantWhen`. An override SHALL outrank `variantField`, and `variantField` SHALL outrank `variantWhen`.

#### Scenario: Colour from a data field
@e2e exclude Component contract: tests/components/CnStatWidgetVariantField.spec.js
- **GIVEN** a stat widget with `content.variantField: "paceStatus"` and an endpoint whose payload has `paceStatus: "warning"`
- **WHEN** the widget renders
- **THEN** the figure uses the warning colour

#### Scenario: Mapped values
@e2e exclude Component contract: tests/components/CnStatWidgetVariantField.spec.js
- **GIVEN** `variantField: "status"`, `variantMap: {"out": "error", "busy": "warning", "ok": "success"}` and a payload `status: "busy"`
- **WHEN** the widget renders
- **THEN** the figure uses the warning colour

#### Scenario: Unknown value falls back
@e2e exclude Component contract: tests/components/CnStatWidgetVariantField.spec.js
- **GIVEN** a `variantField` whose value is not a known variant after mapping
- **WHEN** the widget renders
- **THEN** it falls back to `variantWhen`, as before

#### Scenario: Precedence
@e2e exclude Component contract: tests/components/CnStatWidgetVariantField.spec.js
- **GIVEN** an override, a `variantField` and a `variantWhen`
- **WHEN** they all apply
- **THEN** the override wins, then `variantField`, then `variantWhen`
