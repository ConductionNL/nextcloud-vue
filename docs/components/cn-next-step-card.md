# CnNextStepCard

Shows what a record needs now, next to the button that does it. A short checklist for the current step, one primary action and a line about what follows. Use it at the top of a case, an application or an order, where a handler should not have to search a menu for the next step.

The card renders nothing when it has no checklist. A step that needs no explaining shows no empty card.

## Usage

```vue
<CnNextStepCard
  title="What now? Step 2: handling"
  :items="[
    { label: 'Receipt confirmed', done: true },
    { label: 'Review the open documents', hint: '2 of 5 done' },
    { label: 'Draft the decision' },
  ]"
  action-label="Continue reviewing"
  after="Then: step 3, decision"
  @action="onContinue" />
```

The first item that is not done is shown in bold. That is the one to pick up.

### On a detail page, from the manifest

`CnDetailPage` renders the card above the body from `config.nextStep`. The card follows the record's stage, and the page's primary button moves into it.

```json
{
  "type": "detail",
  "config": {
    "stageField": "status",
    "nextStep": {
      "stages": {
        "in_behandeling": {
          "title": "What now? Step 2: handling",
          "after": "Then: step 3, decision",
          "checklist": [
            { "label": "Confirm receipt", "doneField": "receiptConfirmedAt" },
            { "label": "Review the documents", "doneWhen": { "field": "openDocuments", "op": "eq", "value": 0 } },
            { "label": "Draft the decision", "doneField": "decision" }
          ]
        }
      }
    }
  }
}
```

An item is done when `doneField` holds a value on the record, or when `doneWhen` is true. `doneWhen` takes the same condition as `visibleWhen` on an action. A stage without an entry shows no card.

#### Counts in a checklist item

An item's `label` and `hint` take `{path}` tokens and candidates, as the title does. A stage (or the whole card) may name a `source`, an endpoint in the `endpointSource` shape; its answer is read under `@source`, for counts the record does not hold. An item none of whose candidates fills is left out, so end a list with a plain text.

```json
"beoordeling": {
  "source": { "url": "/apps/dossiq/api/cases/@objectId/scoring/matrix" },
  "checklist": [
    { "label": ["{@source.submissions|plural:bid:bids} received before the closing on {closesAt|date}", "The bids are in"], "doneWhen": { "field": "@source.submissions", "op": "gt", "value": 0 } },
    { "label": ["{@source.evaluators} of the {@source.expectedEvaluators} evaluators have scored", "The evaluators have scored"] }
  ]
}
```

`{path|plural:one:other}` writes a number with the noun that agrees with it ("1 bid", "5 bids"); the nouns sit in the label, so they are translated with it. `{path|words:zero:one:two:...}` writes a small number as the word at its place in the list, from 0 ("\{@source.evaluators|words:Nul:Eén:Twee:Drie\} van de \{@source.expectedEvaluators|words:nul:één:twee:drie\} beoordelaars" reads "Twee van de drie beoordelaars"); a number past the list is written as digits. The source is read again for another record and after each save. While it reads, or after a failed read, the tokens over `@source` stay empty and the next candidate shows.

### As a widget

The `next-step` widget type renders the same checklist inside a detail grid or side column, without the button:

```json
{ "id": "what-now", "type": "next-step", "content": { "stages": { "open": { "checklist": [{ "label": "Assign a handler", "doneField": "assignee" }] } } } }
```

### Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `title` | String | `''` | Heading of the card. |
| `titleTag` | String | `'h3'` | Element the heading renders as. Pick the level that fits the page outline. |
| `items` | Array | `[]` | The checklist: `{ label, done?, hint? }` per item. |
| `actionLabel` | String | `''` | Label of the primary button. Empty renders no button. |
| `actionId` | String | `''` | DOM id for the primary button, so a skip link can land on it. |
| `actionDisabled` | Boolean | `false` | Disable the primary button, for example while its request runs. |
| `after` | String | `''` | One line under the button that says what follows. |
| `afterTitle` (`after-title`) | String | `''` | A bold sentence above `after`, for a stage whose side has no button but a statement. |
| `doneLabel` | String | `'Done'` | Text state of a done item, read by screen readers. |
| `todoLabel` | String | `'To do'` | Text state of an open item, read by screen readers. |

### Events

| Event | Payload | When |
|-------|---------|------|
| `action` | none | The primary button is pressed. |

### Slots

| Slot | Description |
|------|-------------|
| `action` | Replace the primary button with your own control. |

## Accessibility

- The card is a labelled region, named by its heading.
- Every item says "Done" or "To do" in text. The marker is a shape and a colour, and neither reaches a screen reader.
- The button is a native button, reachable with Tab and operable with Enter and Space.

## The board look

In the board look the card is 12px round with 20px 24px 20px 28px padding. The kicker is 13px bold uppercase in the tonal primary text colour, a done marker is a 20px circle on a success tint with a check, the current marker a 2px primary ring, an open marker a 2px grey ring, and the button is 44px high.
## Related

- [CnDetailPage](./cn-detail-page.md) renders this card from `nextStep`.
- [CnStagesWidget](./cn-stages-widget.md) shows where the record is. This card says what to do there.
