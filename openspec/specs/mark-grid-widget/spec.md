# mark-grid-widget Specification

## Purpose

A `mark-grid` widget draws days as a grid, a row per week and a column per weekday, each day a small square that may
carry a one-letter mark in a tone, with a legend and a note under it. The app's endpoint decides what the marks mean;
the widget only draws them. First used for a pupil's attendance this school year (board vaartveld/LqDetail).

## Requirements

### Requirement: A mark grid draws its endpoint's weeks, days and marks

The `mark-grid` widget SHALL read `content.endpointSource` and draw, from its answer, a header row of the answer's
`columns` labels and a row per entry of `rows`, labelled with the row's `label`, with one square per column. A square
SHALL show the cell's `mark` (at most two characters) in the cell's `tone` (`info`, `warning`, `error` or `success`;
any other tone draws untoned), SHALL be grey for `state: "past"`, outlined in the primary colour and marked
`aria-current="date"` for `state: "today"`, and white with a border for `state: "future"` or a missing cell. A cell's
`label` SHALL be its tooltip and its text for a screen reader.

#### Scenario: Aanwezigheid dit schooljaar

- **GIVEN** a pupil page's grid over the pupil's attendance weeks, with week 37 Tuesday marked `L` (warning) and week 38 Wednesday `Z` (info), and today Monday of week 41
- **THEN** the card shows Week 36 to Week 41 under ma di wo do vr, an L on a pale yellow square, a Z on a pale blue square, the Monday of week 41 outlined and the rest of week 41 blank

### Requirement: A mark grid explains its marks under the grid

The widget SHALL draw each `legend` entry with a text as a line of a small square with the entry's mark in its tone
followed by the text, and the answer's `note` as a muted line under the legend. An answer without rows SHALL draw
`content.emptyText` when set, and nothing otherwise.

#### Scenario: Legend

- **GIVEN** the legend `Z · 1 dag ziek, gemeld door haar vader`, `L · 2 keer te laat in het 1e uur` and the note `Geen uren zonder melding`
- **THEN** both lines show under the grid with their keyed squares, and the note under them
