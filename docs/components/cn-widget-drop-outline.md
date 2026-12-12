# CnWidgetDropOutline

The drop target a host mounts beside its `CnDashboardGrid` while a [`CnWidgetPicker`](./cn-widget-picker.md) card is
dragged or placed by keyboard (shared-widget-gallery REQ-SWG-007, board LpDragWidget). It draws a dashed outline over
the cells the card would take, with "\<widget> goes here" and "Column 7, row 3 · 4 wide, 3 high · nothing shifts" (or
"widgets below move down"). It never changes the grid: a drop emits `drop` with `{x, y, w, h, makeRoom}`.

The grid's box, row height and margin are read from `gridElement` at every move; a `CnDashboardGrid` names its
`cellHeight` and `margin` as `data-cell-height` and `data-margin` on its root. Without them `rowHeight` and `inset` apply.

## Import

```js
import { CnWidgetDropOutline } from '@conduction/nextcloud-vue'
```

## Usage

See the example in [`CnWidgetPicker`](./cn-widget-picker.md).

## Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `active` | Boolean | `false` | Whether a card is being dragged or placed by keyboard |
| `title` | String | `''` | The widget's name |
| `size` | Object | `{ w: 4, h: 3 }` | The card's size in cells |
| `columns` | Number | `12` | The grid's column count |
| `placements` | Array | `[]` | The host's placements, to tell free cells from taken ones |
| `gridElement` | Function | `() => null` | Returns the grid element |
| `rowHeight` | Number | `80` | The row height when the grid names none |
| `inset` | Number | `12` | The widget margin when the grid names none |
| `keyboard` | Boolean | `false` | Arrow keys move, Enter places, Escape cancels |
| `start` | Object | `null` | Where the keyboard outline starts |

## Events

| Event | Payload |
|---|---|
| `drop` | `{ x, y, w, h, makeRoom }` |
| `cancel` | Escape, or a drop outside the grid |
