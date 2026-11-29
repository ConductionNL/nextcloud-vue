---
sidebar_position: 5
---

# CnTranslatableTextField

The one input for a widget text that has a value per dashboard language, in a hand-written widget form. It takes the
value as a plain string or a language map (`{ nl: 'Welkom', en: 'Welcome' }`), edits the language the widget window
has chosen, and emits the whole value back: a map once a second language holds text, a plain string otherwise.

Outside a window with languages it behaves as a plain field and emits a plain string. Inside
[`CnAddWidgetModal`](./cn-add-widget-modal.md) with `languages`, it reads the chosen language from the
`cnWidgetTextLanguage` provide. In another language than the primary, a filled field shows the primary text under
it, and an empty one shows "Still empty: English readers see the Dutch text" with the primary text as placeholder.

## Usage

```vue
<CnTranslatableTextField
  :model-value="title"
  :label="t('app', 'Title')"
  @update:model-value="title = $event" />
```

A form that checks a required text uses `hasWidgetText(value)`, and one that reads a stored value uses
`asWidgetText(value, fallback)`, so a language map is kept instead of dropped.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `modelValue` | `String\|Object` | `''` | The value: a plain string or a language map. |
| `label` | `String` | `''` | The field label. For `as="input"` it is the input's accessible name. |
| `placeholder` | `String` | `''` | The placeholder, replaced by the primary text while another language is empty. |
| `as` | `'text'\|'textarea'\|'markdown'\|'input'` | `'text'` | The look: `NcTextField`, a textarea, `CnMarkdownEditor`, or a bare input for a compact row. |
| `rows` | `Number` | `4` | Rows of a textarea or markdown editor. |

Other attributes (`helperText`, `error`, `required`, a test id) go to the input. Class and style stay on the field,
except for `as="input"`, where they go to the input.

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `update:modelValue` | `string \| object` | The whole value after a change. |
