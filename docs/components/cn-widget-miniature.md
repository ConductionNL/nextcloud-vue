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
| `entry` | Object | `null` | The registry entry to draw (`renderer`, `sampleContent`) in place of the shared registry's entry for `card.miniature`; for a host that overlays its own renderer on a shared type |
| `sampleProps` | Object | `null` | Props besides the content the renderer needs to draw its sample without a request (a sample `dataSource`, a fixed `now`); ignored when `content` is given |
| `ncWidget` | Object | `null` | A Nextcloud dashboard widget of another app (`iconUrl` or `iconClass`, `title`, `placeholder`): draws its frame, icon and title over its declared placeholder shape (rows when it declares none) |

## Slots

| Slot | Scope | What |
|---|---|---|
| `miniature` | `{ card }` | Draws the miniature in place of the registry renderer |
