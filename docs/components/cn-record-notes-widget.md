# CnRecordNotesWidget

The `record-notes` widget: a text field of the record in view, edited in place and saved as you type, such as the conversation notes on a contact moment. An optional select writes a second field, for example the outcome, with its own button.

```json
{
  "id": "notes",
  "type": "record-notes",
  "title": "Notes",
  "content": {
    "field": "notes",
    "rows": 8,
    "savedText": "Saved {time}",
    "outcome": {
      "field": "outcome",
      "label": "Outcome",
      "options": [{ "value": "resolved", "label": "Resolved" }, { "value": "callback", "label": "Call back" }]
    }
  }
}
```

A save is a PATCH of only the edited key on the record's OpenRegister object, so a change somebody else made to another key stays. `field` defaults to `notes`, and `savedText` takes `{time}`, the time of the last save. When a save fails the text stays in the field and is saved again on the next keystroke. Without a record id, register and schema the fields are read-only.

## Pickers

`pickers` puts selects in a row above the text, for the fields a conversation is filed under. Each select writes its own field as soon as a value is chosen (a PATCH of that key only); choosing the empty option clears it. A value the record already holds that is not among the options stays selectable, so the record never shows less than it has.

```json
"pickers": [
  { "field": "category", "label": "Subject", "options": [{ "value": "deregistration", "label": "Deregistration letter" }] },
  { "field": "disposition_subject", "label": "Second subject", "options": [{ "value": "shield-address", "label": "Shield the home address" }] }
]
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `content` | `object` | `{}` | `{ field?, label?, rows?, placeholder?, savedText?, savingText?, failedText?, debounceMs?, pickers?: [{ field, label?, placeholder?, options }], outcome?: { field, label?, placeholder?, saveLabel?, options } }`. |
| `objectData` | `object` | `null` | The record in view, as the detail page hands it to a widget. |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `saved` | `{ changes, object }` | Emitted after the record took the change. |
