# stats-block-grid Specification

## Purpose

Let one dashboard card hold several stat figures of any source kind, in a grid.

## Requirements

### Requirement: A stats-block can hold stat tiles in a grid

A `stats-block` widget with `layout: "grid"` and a non-empty `stats` list SHALL draw one stat tile per entry of `stats`, each entry being the `content` a `type: "stat"` widget takes, so that every source kind a stat
supports (aggregate, `ratio`, `elapsed`, `computed`, `weighted`, `endpoint`) resolves. The tiles SHALL sit in
`columns` columns (default 2, clamped to 1 to 4) inside the one card, without a box of their own. Such a widget SHALL
NOT be reported as missing a `dataSource` or `entries`. Without `layout: "grid"` the widget SHALL render as before.

#### Scenario: Je week tot nu toe

- **GIVEN** a stats-block titled "Je week tot nu toe" with `layout: "grid"` and three stats: a count, an elapsed
  average (`occurredAt` to `resolvedAt`, two tickets of 1 and 2 days) and a count
- **WHEN** the dashboard renders it
- **THEN** the card shows three tiles in two columns, the second reading "1,5 dagen"

### Requirement: A stats-block grid can box its tiles

A `stats-block` widget with `layout: "grid"` and `tiles: "box"` SHALL draw each stat tile on a surface of its own:
padding 14px 16px, radius 10px, the hover ground (`--color-background-hover`) as background, with 12px between tiles.
Without `tiles` the tiles SHALL stay without a box, as before.

#### Scenario: Vergaderingen en efficiëntie

- **GIVEN** a stats-block titled "Vergaderingen en efficiëntie" with `layout: "grid"`, `columns: 4` and `tiles: "box"`
- **WHEN** the reports page renders it
- **THEN** each of the four tiles has padding 14px 16px, radius 10px and the hover ground as background

#### Scenario: Je week tot nu toe keeps no box

- **GIVEN** a stats-block with `layout: "grid"` and no `tiles`
- **WHEN** the dashboard renders it
- **THEN** its tiles have no background and no padding
