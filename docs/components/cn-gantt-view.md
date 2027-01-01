---
title: CnGanttView
---

# CnGanttView

Records as bars on a time axis, with the dependencies between them as arrows.
Offered as the `gantt` view mode of an index page when the page declares
`config.gantt` and lists `gantt` in `viewModes`.

## What it draws

- Every record with both dates is one bar on a line of its own, on a day,
  week or month scale. The reader switches the zoom level above the chart.
- With `dependsOnField`, every record a bar waits on gets an arrow to it. An
  arrow into a bar that starts before the other ends is drawn as late.
- With `groupField`, records sit under their parent (usually a project). A
  group collapses to one summary bar from its earliest start to its latest
  end.
- Records with no usable dates (one end missing, unparsable, or an end before
  the start) are listed as **Unplanned** below the chart, never dropped.

## Moving a bar

Unlike `CnDateAxisView`, a Gantt may reschedule, but only when `editable` is
set and there is a `save` function. Dragging a bar, or the left and right
arrow keys on a focused bar (a day, a week with Shift), move both dates by the
same whole number of days. While the save runs the bar shows its new place. A
refused save (the promise rejects) puts the bar back. Every move, saved or
refused, is announced in a live region, so a keyboard user hears the dates.

The arrows are hidden from assistive technology, so a bar that waits on other
records is described by them ("waits on Design"). An arrow into or out of a
collapsed group touches the summary bar's edge.

A moved date is written in the shape it was read in: a bare date stays
`2026-03-04`, a datetime without an offset keeps its precision and gets none
(`2026-03-04T09:00`), anything else becomes an ISO timestamp. A datetime
without an offset is read as the wall time entered, so its day is the same in
every time zone. A touch drag the browser cancels (`pointercancel`) puts the
bar back and saves nothing.

## In a manifest

```json
{
	"id": "tasks",
	"route": "/tasks",
	"type": "index",
	"title": "planninq.tasks",
	"config": {
		"register": "planninq",
		"schema": "task",
		"viewModes": ["table", "gantt"],
		"gantt": {
			"startField": "startDate",
			"endField": "dueDate",
			"dependsOnField": "blockedBy",
			"groupField": "project",
			"labelField": "title",
			"zoom": "week",
			"editable": true
		}
	}
}
```

With `editable: true` and no `moveHandler`, `CnIndexPage` PATCHes both date
fields on the row and refreshes the list. Name a `moveHandler` from the app's
registry to save through the app instead; it gets `{ row, startField,
endField, start, end, startValue, endValue }` and returns a promise.

## Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `rows` | `Array` | `[]` | The records to draw. |
| `startField` | `String` | `''` | The field holding a record's start date. |
| `endField` | `String` | `''` | The field holding a record's end date. |
| `dependsOnField` | `String` | `''` | The ids of the records this one waits on: one id, a list, or reference objects. Empty draws no arrows. |
| `groupField` | `String` | `''` | The parent a record is grouped under. Empty draws one flat list. |
| `labelField` | `String` | `''` | The field a bar is named by, on screen and in its accessible name. |
| `rowKey` | `String` | `'id'` | The row key field. |
| `zoom` | `String` | `'week'` | The scale the chart opens on: `day`, `week` or `month`. |
| `editable` | `Boolean` | `false` | Whether bars can be dragged and moved with the arrow keys. Needs `save`. |
| `save` | `Function` | `null` | Saves a move. Gets `{ row, start, end, startValue, endValue }` and returns a promise; a rejection puts the bar back. |
| `collapsedGroups` | `Array` | `[]` | The group keys that open collapsed. |

## Events

| Event | Payload | Description |
|---|---|---|
| `row-click` | `(row, event)` | A bar or an unplanned record was opened. The click that ends a drag does not open it. |
| `moved` | `{ row, start, end, startValue, endValue }` | A move was saved. |
| `move-refused` | `{ row, error }` | A move was refused and the bar put back. |

## See also

- `utils/ganttLayout.js` — the bars, lines, arrows, summary bars and scale.
- `CnDateAxisView` — rows on a time scale that never reschedules.
- `CnIndexPage` — `config.gantt` and `viewModes` wire the mode.
