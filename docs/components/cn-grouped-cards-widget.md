# CnGroupedCardsWidget

Groups of cards side by side, read from an app endpoint. Registered under the `grouped-cards` widget type, for detail
pages and dashboards.

The board DqZaaktype ("Fasen en taken") draws each phase of a case type as a grey panel with its task cards (title,
role, lead time) and closes the grid with a dashed box of the acts available in every phase. dossiq answers that shape
at `GET /api/case-types/{id}/phases`; the widget is generic and reads any payload of groups with items.

## Content shape

```json
{
  "id": "case-type-phase-board",
  "type": "grouped-cards",
  "title": "Phases and tasks",
  "content": {
    "endpointSource": { "url": "/apps/dossiq/api/case-types/@objectId/phases" },
    "groupsPath": "phases",
    "itemsKey": "tasks",
    "groupTitle": "Phase {order}: {name}",
    "groupCount": { "one": "{count} task", "other": "{count} tasks" },
    "itemTitle": "{title}",
    "itemMeta": ["{candidateGroups}", "{leadTimeDays} working days"],
    "columns": 2,
    "extraGroup": { "title": "Always available", "path": "alwaysAvailable", "itemText": "{label}", "join": " · " },
    "emptyText": "This case type has no phases yet"
  }
}
```

| Key | Meaning |
|---|---|
| `endpointSource` | `{ url, params?, responsePath? }`, tokens such as `@objectId` resolve as on every widget. |
| `groupsPath` | Where the list of groups sits in the payload (default `groups`). |
| `itemsKey` | The list of cards in each group (default `items`). |
| `groupTitle`, `itemTitle` | Templates (`{path}` tokens, as in a record list). |
| `itemMeta` | A template, or a list joined with " · "; a part whose token is empty is left out. A part `{ count, one, other }` is the number at the card's `count` path in the singular or plural text, `{count}` filled in ("1 free place", "3 free places"); a part `{ text, when }` shows only when the local condition holds on the card ("You are signed up"). |
| `groupCount` | `{ one, other }` with `{count}`: a count pill in the group header. |
| `extraGroup` | `{ title, path, itemText, join? }`: a dashed box of entries read at `path`, on one line. |
| `columns` | Groups side by side (1 to 4, default 2); one column on a narrow screen. |
| `actions` | A row of actions above the groups, as CnActionButtons draws them, drawn also while there are no groups (DqZaaktype "Bekijken als flow", "Taak toevoegen"). |
| `detail` | `{ url, params?, responsePath?, title?, fields: [{ label, value }] }`: each card's title becomes a button that opens a panel below the groups. `url` is read for the card (`@item.<path>` is the card's own value, URL-encoded), `title` and each field's `value` are templates filled from the answer, and a field that does not fill is left out. Closing the panel returns the focus to the card. |
| `download` | `{ label?, fileName?, columns: [{ header, value }] }`: a button above the groups that downloads a CSV of the cards shown (the groups as drawn, so the answer's own filter is applied). `value` is a template filled from the card, `{group}` being its group's title; a cell that starts with `=`, `+`, `-` or `@` is written as text. `fileName` defaults to `export.csv`. |
| `truncatedPath`, `truncatedText` | The payload path that is `true` when the endpoint cut its answer short (default `truncated`), and the warning then drawn above the groups (default "Not every item is shown: the list was cut short."). |
| `emptyText`, `groupEmptyText`, `errorText` | The texts of an empty grid, an empty group and a failed read. A failed read offers Try again. |
| `groupLines` | Templates drawn under a group's title, each left out when it does not fill. An entry `{ text, when }` is drawn only when the local condition `when` (`{ field, op, value }`, `all` / `any`) holds on the group; an entry `{ count, one, other }` (with an optional `when`) counts as an `itemMeta` part does. |
| `itemActions` | Actions on every card, drawn as CnActionButtons draws them (`api-call`, `open-form`, `navigate`, ...). `@item.<path>` and `@group.<path>` in their strings read the card and its group: URL-encoded in `url`, `target` and `href`; a string that is exactly one token takes the value with its type. `visibleWhen` is the local condition over `item.<path>` and `group.<path>`, so Join, Move here and Leave each show when they apply. |
| `itemActionsMenu` | `true` puts each card's `itemActions` in one icon-only "···" menu named "Actions for \{title\}" instead of a row of buttons; in the board look the trigger is the 34px bordered square of a row menu (DqZaaktype "Fasen en taken"). |
| `groupProgress` | `{ valuePath, label? }`: a progress bar of the group's value (0 to 100) at `valuePath`, `label` filled from the group. |
| `itemFilter` | `{ value, path, all? }`: shows only the cards whose field at `path` equals the page choice in `value` (for example `"@workspace.state"`, written by a `CnWorkspaceFilterWidget` chip row that keeps its choice in the address). Several choices joined with a comma match any of them, and a list field matches when it holds one. An empty choice or the `all` value (default `all`) shows every card. The filter is applied on the cards already read, so a choice makes no new request. |
| `heading` | A template filled from the payload, drawn as a heading above the groups when the widget is a page of its own (`{name}` of an offer). |
| `extraItemsKey`, `extraItemsHeading` | A second list of each group under its own heading (who did not sign up, the courses still to do). `extraItemTitle`, `extraItemMeta` and `extraItemActions` work as for the cards; a plain string entry reads as `{ value }`. |
| `itemLook` | `"rows"` draws a group's entries as plain rows instead of cards (DqSociaalDomein Gezinsplan). |
| `itemFlag` | `{ field, label }`: a card whose `field` is true carries `label` ("Overdue") in the error colour. |
| `itemsPath`, `itemGroupField` | Read the cards from one flat list of the payload: a card joins the group whose `id` its `itemGroupField` names. |
| `ungroupedTitle` | With `itemsPath`, the group of the cards that name no group. Without it they are left out. |

A template, or a part of `itemMeta`, may be a list of candidates: the first that fills (`["{provider.name}", "No provider recorded"]`).

A language map (`{ "nl": "Ontvangst", "en": "Intake" }`) reads in the user's Nextcloud language, then Dutch, then
English. A list of plain values reads joined with ", ". Every text goes through the app's translate.

## Example: a detail panel, a download and the truncation warning

```json
{
  "type": "grouped-cards",
  "content": {
    "endpointSource": { "url": "/apps/stackiq/api/gemma" },
    "groupTitle": "{name}",
    "itemTitle": "{title}",
    "detail": {
      "url": "/apps/stackiq/api/components/@item.id",
      "title": "{name}",
      "fields": [
        { "label": "Owner", "value": "{owner}" },
        { "label": "Supplier", "value": "{supplier}" }
      ]
    },
    "download": {
      "label": "Download as CSV",
      "fileName": "gemma-plate",
      "columns": [
        { "header": "Layer", "value": "{group}" },
        { "header": "Component", "value": "{title}" }
      ]
    },
    "truncatedText": "Only the first 500 components are shown."
  }
}
```

## Accessibility

Each group is a `section` named by its heading, its cards a list, so a screen reader announces "Phase 1: Intake, 2
tasks" before the cards.

## Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `content` | `Object` | `{}` | The configuration above. |
| `objectId` | `String\|Number` | `null` | The record id, for the `@objectId` token. |
| `objectData` | `Object` | `null` | The record, for `@object.<field>` tokens. |

## Example: pickers and a filter row over the same widget

A `CnWorkspaceFilterWidget` writes the choice to the workspace and to the address (`urlKey`). A picker whose value sits in the widget's `endpointSource.params` makes the widget read again with that value as a query parameter. A filter row read by `itemFilter` only hides cards.

```json
{
  "type": "workspace-filter",
  "content": { "label": "View", "writes": "@workspace.view", "urlKey": "view", "endpointSource": { "url": "/apps/stackiq/api/views" } }
}
```

```json
{
  "type": "workspace-filter",
  "content": { "style": "chips", "writes": "@workspace.state", "urlKey": "state", "default": "all",
    "options": [{ "value": "all", "label": "All" }, { "value": "covered", "label": "Covered" }, { "value": "gap", "label": "Gap" }] }
}
```

```json
{
  "type": "grouped-cards",
  "content": {
    "endpointSource": { "url": "/apps/stackiq/api/gemma", "params": { "view": "@workspace.view" } },
    "itemFilter": { "value": "@workspace.state", "path": "state" },
    "groupTitle": "{name}",
    "itemTitle": "{title}"
  }
}
```
