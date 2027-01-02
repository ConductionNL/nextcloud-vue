# CnCompareWidget

Two records or two endpoint answers side by side, with what differs marked. It is the `compare` widget type, so a run, scenario or match comparison is manifest config.

## Why it exists

Comparison pages (run against run, scenario against scenario, a purchase order against its receipt and invoice) all do the same thing: read two records, show chosen fields in two columns, and make the differences easy to see. Each app built its own page for it.

## Usage

```json
{
  "id": "run-compare",
  "type": "compare",
  "title": "Compare runs",
  "content": {
    "fields": ["status", { "key": "total", "label": "Total" }, "tags"],
    "pick": true,
    "options": [{ "id": "run-1", "label": "Run 1" }, { "id": "run-2", "label": "Run 2" }],
    "left": { "register": "app", "schema": "run", "idParam": "left" },
    "right": { "register": "app", "schema": "run", "idParam": "right" }
  }
}
```

A side is one of `{ record }`, `{ endpoint }` (an app path whose JSON answer is compared; `{name}` placeholders in it are filled from the route params, then the query, and URL-encoded, so `/apps/x/api/runs/{left}` reads `?left=` off the page address; a placeholder with no value leaves the side empty) or `{ register, schema, id | idParam }`, where `idParam` names a route parameter and `id` may be `@objectId` or `@object.<field>` off the detail page's record (a list field gives its first entry; a token that does not resolve leaves the side empty). With `pick: true` each column header becomes a picker over `options`; choosing one reloads that side. `optionsSource` (an app path) reads those choices from an endpoint instead of `options`; `flowSource` (an app path listing flows) adds a flow picker above the table, and `{flow}` in `optionsSource` is filled with the chosen flow, so the sides offer nothing until one is chosen. Both endpoints answer a list or `{ results }` of `{ id, label }` (`name` or `title` stand in for `label`), read with the person's own session; an error shows in the widget's alert line and leaves the sides empty. A list or object that differs shows one row per item under its field, and only the items that differ are marked.

