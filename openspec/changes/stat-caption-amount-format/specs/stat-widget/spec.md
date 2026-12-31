## ADDED Requirements

### Requirement: A caption count can be written as an amount

A stat tile with a caption count of its own (`captionSource`, not a share) SHALL write that count with `content.captionFormat` when it is set, in the figure of `captionFigure` and in the `{count}` token of the caption. `captionFormat` has the shape of `content.format` (`style`, `currency`, `decimals`, `prefix`, `suffix`). Without it the count SHALL be written as a plain number in the reader's locale, as before.

#### Scenario: Open invoices with an overdue part

- **GIVEN** a stat tile summing open invoices, with a `captionSource` summing the overdue ones, `captionFigure: true`, `captionFormat: { style: "currency", currency: "EUR" }` and a `captionVariantWhen` rule `gt 0 -> error`
- **WHEN** the tile renders and the overdue sum is 3100
- **THEN** it shows the total, then a smaller figure in red reading "€ 3.100" in Dutch

#### Scenario: Nothing overdue

- **GIVEN** the same tile whose overdue sum is 0
- **WHEN** the tile renders
- **THEN** no second figure shows

#### Scenario: Without a caption format

- **GIVEN** a tile with `captionFigure: true` and no `captionFormat`
- **WHEN** the tile renders
- **THEN** the figure is a plain number, as before
