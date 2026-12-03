# CnStatGridWidget

The `stat-grid` widget: several figures in a grid inside one card. Board DqDagAfsluiten draws "Uw dag" this way: Geopend, Vastgelegd, Uren and Klaar te zetten, two to a row, each a label, a large figure and a line under it.

- Each cell is a [`stat`](./cn-stat-widget.md) drawn flat and stacked: `label`, `valueField`, `caption`, `format` and the other stat keys.
- The cells read the grid's `endpointSource`. A cell that names its own `endpointSource` reads that instead, so one figure can come from another app (the hours from humaniq beside dossiq's own counts).
- On a detail page the grid takes the host's titled card (its `title` and `subtitle`), as a content-only widget: it draws no card of its own.
- With `tiles: "box"` each figure sits on a small grey tile of its own, 10px apart: a 13px label over a 17px value and a 13px caption (board DqTenant "Facturatie"). Without it the figures are parts of the card, as in "Uw dag".
- A cell with `visibleWhen` (the shared condition, `appInstalled` included) shows only once the condition holds. A condition that fails, or cannot be read, hides the cell; the other cells stay.

## Usage

```json
{
  "id": "eod-figures",
  "type": "stat-grid",
  "title": "Your day",
  "content": {
    "columns": 2,
    "endpointSource": { "url": "/apps/dossiq/api/personal-queue/end-of-day" },
    "cells": [
      { "label": "Opened", "valueField": "figures.0.value", "caption": "{figures.0.note}" },
      { "label": "Notes recorded", "valueField": "figures.1.value", "caption": "{figures.1.note}" },
      {
        "label": "Hours",
        "valueField": "hours",
        "caption": "already in humaniq",
        "format": { "style": "decimal", "decimals": 2 },
        "endpointSource": { "url": "/apps/humaniq/api/time-entries/summary" },
        "visibleWhen": { "appInstalled": "humaniq" }
      }
    ]
  }
}
```

## Content

| Key | Type | Description |
|-----|------|-------------|
| `columns` | Number | Cells to a row, 1 to 4; 2 by default. |
| `tiles` | String | `box` draws each figure on a grey tile of its own; empty (default) keeps them flat in the card. |
| `endpointSource` | Object | The endpoint the cells read unless they name their own (`url`, `params?`, `responsePath?`). |
| `cells` | Array | The figures, in order. Each is a stat's content plus `endpointSource?` and `visibleWhen?`. |

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `content` | Object | `{}` | The grid, see Content. |
