---
sidebar_position: 46
---

import Playground from '@site/src/components/Playground'
import GeneratedRef from './_generated/CnObjectCalendar.md'

# CnObjectCalendar

Month calendar that plots objects by a date property (`dateField`), with
optional day-spanning via `endDateField`. Navigating months emits
`range-change` so the host can (re)fetch objects for the newly visible
window — the component never fetches anything itself.

## Try it

<Playground component="CnObjectCalendar" />

## Props

<GeneratedRef />

Besides `objects`/`dateField`/`endDateField`/`visibleDate` above: `titleField`
picks the object property shown as an event's label (falls back to
`title`/`name`/the row key); `rowKey` is the object property used as each
object's identity (defaults to `id`); `maxEventsPerDay` caps how many events a
day cell shows before a "+N" overflow.

`groupBy` names a field whose value folds a day's events into one chip with
their count when two or more of them share it; an event whose value no other
event of that day shares stays a plain event. Clicking a chip emits
`day-select` for that day, as "+N" does.

```vue
<CnObjectCalendar :objects="sessions" date-field="startDate" group-by="room" />
```

## Fetching pattern

`objects` is expected to already be scoped to the visible range — typically
the response of OpenRegister's
`GET /api/views/{id}/calendar?start=&end=`. Wire `range-change` (fired on
mount and after every month navigation) to a re-fetch:

```vue
<CnObjectCalendar
  :objects="objects"
  date-field="dueDate"
  end-date-field="endDate"
  v-model:visible-date="visibleDate"
  :loading="loading"
  @range-change="fetchCalendarObjects"
  @object-click="openObject" />
```

```js static
async fetchCalendarObjects({ rangeStart, rangeEnd }) {
  this.loading = true
  const { data } = await axios.get(url, { params: { start: rangeStart, end: rangeEnd } })
  this.objects = data.objects
  this.loading = false
},
```

The emitted `rangeStart`/`rangeEnd` cover the full displayed grid (the month
padded to whole Sunday–Saturday weeks), matching the query parameters the
OpenRegister calendar endpoint expects.

## Keyboard and events

The month is an ARIA grid with a roving tab stop: arrow keys move between days (past the edge the month moves too), Home and End jump to the start and end of the week. Each entry is a button, and the "+N" overflow count is a button that emits `day-select` with the day as `YYYY-MM-DD` (`CnIndexPage` answers by showing the table filtered to that day).

## Slots

- `#day-event="{ object, day }"` — override a single day's event entry
  (default renders the object's title).
