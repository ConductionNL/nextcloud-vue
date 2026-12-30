# CnMarkGridWidget

The `mark-grid` widget: days as a grid, a row per week and a column per weekday. Each day is a small square that can carry a one-letter mark in a tone; a legend and a note explain the marks under the grid. Board vaartveld/LqDetail draws a pupil's "Aanwezigheid dit schooljaar" this way: Z for a day off sick, L for late, today outlined and the days still to come blank.

- The widget draws whatever its endpoint answers: the app decides the weeks, the marks and their wording.
- A cell's `state` is `past` (grey square), `today` (outlined in the primary colour, `aria-current="date"`) or `future` (white square with a border). A missing cell draws as `future`.
- A cell's `tone` is `info`, `warning`, `error` or `success`; its `label` is the tooltip and the screen-reader text.
- On a detail page the grid takes the host's titled card (`title`), as a content-only widget: it draws no card of its own.

## Usage

```json
{
  "id": "pupil-attendance-weeks",
  "type": "mark-grid",
  "title": "Attendance this school year",
  "content": {
    "endpointSource": { "url": "/apps/learniq/api/pupils/@object.ncUserId/page", "responsePath": "attendanceWeeks" },
    "caption": "Attendance per day",
    "emptyText": "No school days yet"
  }
}
```

The endpoint answers:

```json
{
  "columns": [{ "key": "mon", "label": "ma" }, { "key": "tue", "label": "di" }],
  "rows": [
    { "key": "2026-37", "label": "Week 37", "cells": { "mon": { "state": "past" }, "tue": { "state": "past", "mark": "L", "tone": "warning", "label": "Te laat" } } }
  ],
  "legend": [{ "mark": "L", "tone": "warning", "text": "2 keer te laat in het 1e uur" }],
  "note": "Geen uren zonder melding"
}
```

## Content

| Key | Type | Description |
|-----|------|-------------|
| `endpointSource` | Object | The endpoint that answers `columns`, `rows`, `legend` and `note` (`url`, `params?`, `responsePath?`). |
| `caption` | String | The table's name for a screen reader. |
| `emptyText` | String | Shown when the answer has no rows; nothing is drawn without it. |

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `content` | Object | `{}` | The grid, see Content. |
| `objectId` | String \| Number | `null` | The current record's id, for the `@objectId` token. |
| `objectData` | Object | `null` | The current record, for `@object.<field>` tokens. |

## Spec

`openspec/specs/mark-grid-widget/spec.md`
