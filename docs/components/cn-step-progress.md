---
sidebar_position: 13
---

# CnStepProgress

Where a record stands in its ordered steps: "Step 4 of 5" and a row of small straight dots, one per step. A dot is done, current, missed or todo. It is the `steps` table cell of [CnCellRenderer](./cn-cell-renderer.md#step-progress-cells) and the `steps` header chip of a detail page (`config.headerFields`), so a work queue column and a case header show the same thing from the same configuration.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `record` | Object | `null` | The record: a table row, or the detail page's object. |
| `config` | Object | `{}` | The configuration below. |
| `inline` | Boolean | `false` | Label and dots on one line (the header chip) instead of stacked (the cell). |

## Configuration

```json
{
  "stepsSource": {
    "url": "/apps/myapp/api/case-types/@object.caseType/blueprint?case=@objectId",
    "path": "statusTypes",
    "labelField": "name",
    "orderField": "order",
    "dateField": "reachedAt",
    "offPathField": "offPath"
  },
  "currentField": "status",
  "missedWhenSkipped": true,
  "label": "position",
  "dots": true
}
```

| Key | Meaning |
|-----|---------|
| `stepsSource` | Where the steps come from. With `url` it reads an endpoint, with the field names of the [stages widget](./cn-stages-widget.md)'s `stagesEndpoint` (`path`, `idField`, `labelField`, `orderField`, `offPathField`, `dateField`). The url takes `@objectId`, `@object.<field>` and `@row.<field>`, all read off the record. Records that resolve to the same url share one request. With `field` instead of `url` it reads a list on the record itself. `missedField` names a row flag that marks a step missed; `deadlineField` names a row date after which a step not yet reached is missed. |
| `currentField` | The record field holding the current step's id (default `status`). A reference object reads its `id`. |
| `missedWhenSkipped` | A step before the current one that has no `dateField` value was skipped and reads as missed. `true` for every record, or a dot path into the steps response whose value turns it on (`caseType.stepProgress`), so the record's own type decides. |
| `label` | `position` (default, "Step 4 of 5"), `name` (the current step's name), `both`, or `none`. Missed steps add "· 1 missed" to a visible label. |
| `text` | A template with `{current}`, `{total}` and `{name}` that replaces the visible label, missed count included: `"stap {current} van {total}"` for the KVK case header line. On a detail page it goes through the page's translate function. The screen reader sentence is unchanged. |
| `dots` | `false` drops the dots (a header line that only says the position). |

A side status (`offPathField`) is left out unless the record is on it, as in the stages widget. A record on none of the steps shows a dash.

## Colours

Only CSS variables, so a theme sets them:

| State | Variable | Default |
|-------|----------|---------|
| done | `--cn-step-progress-done` | `--color-success` |
| current | `--cn-step-progress-current` | `--color-primary-element` |
| missed | `--cn-step-progress-missed` | `--color-error` |
| todo | `--cn-step-progress-todo` | `--color-border-dark` |

The dots are straight (no radius), 4px high (`--cn-step-progress-dot-height`).

## Accessibility

The dots are hidden from assistive technology. One sentence carries the same facts as screen reader text and as the tooltip: "Step 4 of 5, current step: Inschrijving, missed: Deponering". The visible label names missed steps in words too, so the state never rests on colour alone (WCAG 1.4.1).
