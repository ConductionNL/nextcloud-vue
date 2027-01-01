## ADDED Requirements

### Requirement: A column or field can show a pill or a basis-point percentage
`CnCellRenderer`'s `format` prop SHALL accept `style: 'pill'` with a `values` map, and `style: 'basisPoints'`. A pill SHALL show the mapped, translated label in the mapped variant, and an unmapped value SHALL show as a neutral pill with the value itself. A basis-point value SHALL render as a percentage in the reader's locale (the value divided by 100, up to two fraction digits unless `decimals` is given). For either style, an empty value SHALL render as an empty cell.

#### Scenario: A mapped value shows as a coloured pill
- **GIVEN** an index column declared with `format: "pill"` and a value map
- **WHEN** the page renders
- **THEN** each cell shows the value as a coloured pill with the mapped label and colour, and an unmapped value shows as a neutral pill
@e2e exclude covered by CnCellRendererPillBasisPoints.spec.js (jest): a mapped value renders a CnStatusBadge with the mapped label and variant, a variant-only entry keeps the value as label, an unmapped value is a default pill, and an empty value renders nothing.

#### Scenario: A basis-point value shows as a percentage
- **GIVEN** a column or detail field declared with `format: "basisPoints"`
- **WHEN** the value is `1250`
- **THEN** it renders as `12,5%` in the reader's locale, and a missing value renders as an empty cell
@e2e exclude covered by CnCellRendererPillBasisPoints.spec.js (jest): 1250 renders 12,5% for a Dutch reader and 12.5% for an English one, decimals fixes the fraction digits, and a missing value renders an empty cell.

### Requirement: A detail field can show its trend against the previous record
A `CnDetailGrid` item SHALL accept `previousValue`, the same field on the previous record of its group, and `previousDisplay`, the previous value as shown. When both the item's value and `previousValue` are numbers, the grid SHALL show an up, down or equal trend after the value, with a translated label that names the previous value. Otherwise it SHALL show no trend.

#### Scenario: The trend shows beside the value
- **GIVEN** a detail card with a field that compares the current value with the previous record of the same group
- **WHEN** the previous record exists
- **THEN** the trend (up, down, equal) shows beside the value
@e2e exclude covered in part by CnDetailGridTrend.spec.js (jest): an item with a numeric previousValue shows ↑, ↓ or = with the label "Up from", "Down from" or "Same as before", and no trend without a previous value or for a value that is not a number. The data widget finds the previous record itself from an override `trend: { groupBy, orderBy }`, covered by CnObjectDataWidgetTrend.spec.js and previousRecordTrend.spec.js.
