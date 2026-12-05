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
