# record-list-time-column-and-band Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [record-list-time-column-and-band](../../)

## Purpose

A `rows` record list row can lead with two short columns and can stand on a tinted band.

## ADDED Requirements

### Requirement: A record list row can lead with a second column

- CnRecordListWidget SHALL take `content.secondLeading`, a template filled per row like `leading`, and SHALL draw it as
  a column after the `leading` text and before the title. A row whose template does not fill SHALL draw no second column.
- With a second column the `leading` column SHALL narrow to fit a short number.

#### Scenario: LqToday "Mijn lessen vandaag"

- **GIVEN** a lessons list with `leading: "{hour}"` and `secondLeading: "{time}"`
- **THEN** the row of the first hour reads "1", then "08:30 - 09:20", then "Nederlands · H4b"

### Requirement: A record list row can stand on a tinted band

- CnRecordListWidget SHALL take `content.bandWhen`, a condition over the row, and SHALL draw each `rows` row where it
  holds on a tinted band in the primary tint, without the rule above it. Other rows SHALL be drawn as before.

#### Scenario: The next lesson

- **GIVEN** a lessons list with `bandWhen: { field: "next", op: "eq", value: true }`
- **WHEN** the fourth hour's lesson carries `next: true`
- **THEN** that row, and only that row, stands on the band
