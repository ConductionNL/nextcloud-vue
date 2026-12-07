# CnWidgetMiniature

A [`CnWidgetPicker`](./cn-widget-picker.md) card's miniature: the widget itself, scaled down (shared-widget-gallery
REQ-SWG-009). For a card whose `miniature` names a registry type it mounts that entry's `renderer` with its
`sampleContent` and `preview: true` once the card scrolls into view, so no request is sent. A type without
`sampleContent`, or a renderer that fails, shows the card's icon. The frame is `aria-hidden`, inert and takes no focus.

## Import

```js
import { CnWidgetMiniature } from '@conduction/nextcloud-vue'
```

## Usage

```vue
<CnWidgetMiniature :card="{ type: 'markdown', miniature: 'markdown', icon: 'TextBox' }" />
```

## Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `card` | Object | required | The card: `miniature` names the registry type, `icon` is the fallback |
| `content` | Object | `null` | Sample content in place of the type's own |

## Slots

| Slot | Scope | What |
|---|---|---|
| `miniature` | `{ card }` | Draws the miniature in place of the registry renderer |
