# stat-widget Specification

## Purpose

The line under a KPI number can count something else than the number does.

## Requirements

### Requirement: A stat tile's caption can carry its own count

When `content.captionSource` is set, the stat tile SHALL read that count, fill `{count}` in the caption with it and
test `captionVariantWhen` against it. While the count is zero the caption SHALL be left out, or read
`captionSource.zeroText` when set. When the count cannot be read the caption SHALL be left out and the tile's value
SHALL still show. A tile without `captionSource` SHALL render as before.

#### Scenario: Requests that wait too long

- **GIVEN** a tile counting 3 pending requests, with caption "{count} wacht al lang" and a `captionSource` whose filter matches 1
- **WHEN** the tile renders
- **THEN** it shows 3, and under it "1 wacht al lang" in the colour of the matching `captionVariantWhen` rule

#### Scenario: Nothing waits

- **GIVEN** the caption's count is 0 and `zeroText` is "Niemand wacht lang"
- **WHEN** the tile renders
- **THEN** the caption reads "Niemand wacht lang" without the rule's colour

### Requirement: A caption count can stand as a second figure

When `content.captionFigure` is `true` and the caption has its own count (`captionSource`, not a share), the stat tile
SHALL draw that count as a second figure after the tile's number, at about half the number's size and in the caption's
colour (`captionVariantWhen` / `captionVariant`), and SHALL leave `{count}` out of the caption text. In a card narrower
than about 230px the second figure SHALL stand below the number. While the count is zero or unread no second figure
SHALL show and the caption SHALL behave as without the option. A tile without `captionFigure` SHALL render as before.

#### Scenario: Environments with a fault

- **GIVEN** a tile counting 3 active environments, caption "{count} met een storing", a `captionSource` that counts 1 and a `captionVariantWhen` rule `gt 0 -> error`
- **WHEN** the tile renders with `captionFigure: true`
- **THEN** it shows 3, then a smaller red 1, and the caption "met een storing"

#### Scenario: No faults

- **GIVEN** the same tile whose caption count is 0
- **WHEN** the tile renders
- **THEN** it shows 3 with no second figure, and the caption is left out (or reads `zeroText`)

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

### Requirement: A caption count is written in the reader's locale

The `{count}` token of a stat caption with its own count (`content.captionSource`) SHALL be formatted with the reader's locale.

#### Scenario: A Dutch reader sees grouped thousands
- **GIVEN** a stat tile with `caption: "{count} messages"` and a `captionSource` that reads 3912
- **WHEN** the reader's locale is nl-NL
- **THEN** the caption SHALL read "3.912 messages"

@e2e exclude A formatting rule; the unit test mounts the tile with the locale mocked.

### Requirement: A stat caption token can carry a format

A stat tile's caption token SHALL accept a template format (`{path|format}` or `{path|format:arg}`) and SHALL fill it from the endpoint payload as a template token is filled. A token without a format SHALL keep its current behaviour.

#### Scenario: PqContract recurring value

- **GIVEN** the payload `{ monthlyValue: 3500, annualValue: 42000 }` and the caption `per month, from {annualValue|currency} a year`
- **THEN** the caption reads "per maand, uit € 42.000,00 per jaar" in Dutch

### Requirement: A stat caption can take a singular and a plural form

A stat tile whose `caption` is `{ singular, plural }` SHALL show the singular when the count is one and the plural
otherwise. The count SHALL be the caption's own count when the tile has a `captionSource`, else the tile's number. The
chosen form SHALL be translated on its own and then filled as a string caption is. `zeroText` SHALL still apply at
zero. A string caption SHALL work as before.

#### Scenario: One case ends today

- **GIVEN** a tile with `caption: { singular: "{count} ends today", plural: "{count} end today" }` and a caption source counting one case
- **WHEN** the tile renders in Dutch
- **THEN** the caption reads "1 loopt vandaag af"

#### Scenario: Two cases end today

- **GIVEN** the same tile with a caption source counting two cases
- **WHEN** the tile renders in Dutch
- **THEN** the caption reads "2 lopen vandaag af"

### Requirement: A stat tile's caption can show a share

A stat tile with `captionSource.kind: "ratio"` SHALL read the `denominator` part, and the `numerator` part when one is
named, each with its own `metric`, `field`, `filter` and `via`, against the caption source's register and schema (by
default the tile's). The share SHALL be the numerator (the tile's own value when no numerator is named) over the
denominator, times 100. `{ratio}` and `{count}` in the caption SHALL read the share with `decimals` fraction digits (0 by
default) in the reader's locale. A zero or unread denominator SHALL leave the caption out. A `captionSource` without
`kind` SHALL count as before.

#### Scenario: An age bucket's share of the open total

- **GIVEN** a tile summing `grossAmount` of the invoices 1 to 30 days late (EUR 14.320) with `caption: "{ratio}% van open"` and a ratio caption source whose denominator sums `grossAmount` of all open invoices (EUR 96.410)
- **WHEN** the tile renders
- **THEN** the caption under the amount reads "15% van open"

#### Scenario: No total

- **GIVEN** the denominator reads 0
- **WHEN** the tile renders
- **THEN** no caption is shown

### Requirement: A caption token can take the tile's own number format

A stat caption token written `{path|tile}` SHALL be replaced by the value at `path` in the endpoint payload, formatted with the tile's `content.format`, and by nothing when the payload holds no value there.

#### Scenario: A comparison tile names the previous period's rate
- **GIVEN** a stat tile with `format: { style: "percent", decimals: 1 }`, an endpoint payload `{ rate: 11.1, previousPeriod: { rate: 21.5 } }` and `caption: "was {previousPeriod.rate|tile} in the period before"`
- **WHEN** the reader's locale is nl-NL
- **THEN** the caption SHALL read "was 21,5% in the period before"

#### Scenario: A missing value leaves the token empty
- **GIVEN** the same tile with `caption: "was {previousPeriod.missing|tile}"`
- **THEN** the caption SHALL read "was"

@e2e exclude A formatting rule; the unit test mounts the tile with the locale mocked.

### Requirement: A stat tile can read its limit as a count and show "value of limit"

A stat tile MAY declare `limitSource`, a count of its own (register and schema default to the tile's source). Its
result SHALL be the tile's limit, and a failed read SHALL leave the limit out. A tile MAY declare `limitStyle: "of"`;
the value and the limit SHALL then draw as one headline, "{value} of {limit}", and reaching the limit SHALL NOT tint
the tile.

#### Scenario: Board PqWachtrij

- **WHEN** the queue's tile counts the open unassigned tickets within their deadline (9), with `limitSource` counting
  all open unassigned tickets (12) and `limitStyle: "of"`
- **THEN** the tile reads "Binnen de termijn" over "9 van 12"
- **AND** no "/ 12" and no amber tint

### Requirement: Stat tile counts that load together go out as one request

When two or more stat tiles (or a tile and its caption) read a `count` in the same task, the widget SHALL send those
counts as one request to OpenRegister's batch count endpoint, each filter with its tokens resolved and in the form the
list request sends it, and SHALL read a count its own way (aggregation `value`, or the list endpoint's total) when it
is alone, when its filter still holds an unresolved token, when the endpoint withholds it, or when the batch fails.

#### Scenario: dossiq My work count tiles

- GIVEN My work with count tiles filtered on `assignee: @me`
- WHEN the page loads
- THEN their counts arrive in one `POST /apps/openregister/api/objects/counts`
- AND no tile sends its own `aggregations/.../value` request
- AND each number equals the list's total for that filter

#### Scenario: An OpenRegister without the batch endpoint

- GIVEN the batch request answers 404
- THEN every tile reads its count with its own request, as before

### Requirement: A count the batch withholds is not asked again

When OpenRegister's batch count endpoint answers a count with `count: null` (the register or schema is unknown or not
readable for the reader), the widget SHALL settle that count as a failed read at once and SHALL NOT send its own
aggregation or list request for it. A count that is alone, a result without a `count` and every count of a failed
batch SHALL still be read the widget's own way.

#### Scenario: A board tile on an app that is not installed

- GIVEN two count tiles on `dossiq/case` and no dossiq register on the server
- WHEN the board loads
- THEN their counts go out in one `POST /apps/openregister/api/objects/counts`, which answers `count: null` for both
- AND no tile sends an `aggregations/dossiq/case/value` or `objects/dossiq/case` request
- AND each tile shows its error state, not a zero

#### Scenario: The batch endpoint fails

- GIVEN the batch request answers 404 or a short result list
- THEN every tile reads its count with its own request, as before

### Requirement: A stat tile can show what is left of its limit

A stat tile MAY declare `limitStyle: "remaining"`. The figure after "/" SHALL then be the limit minus the tile's value,
never below 0, and reaching the limit SHALL NOT tint the tile. While the value is unread the figure SHALL be left out.
A tile that declares both `limitSource` and a static `limit` SHALL use the static `limit` when the count, once read,
is null or 0.

#### Scenario: Hours still to book this week

- **WHEN** the tile sums the viewer's hours booked this week (32), with `limitSource` summing the viewer's contract
  hours per week (40) and `limitStyle: "remaining"`
- **THEN** the tile reads "32 / 8"
- **AND** no amber tint

#### Scenario: More booked than the contract

- **WHEN** the viewer booked 44 hours against 40 contract hours
- **THEN** the tile reads "44 / 0"

#### Scenario: No contract on record

- **WHEN** the `limitSource` sum answers 0 (no contract) and the tile declares `limit: 40`
- **THEN** the tile reads "32 / 8"
