# CnWidgetStyleEditorModal

Isolated host (ADR-004) for editing a single dashboard-widget's chrome: its title override, background colour, and icon. It is a pure editor — it does NO API and NO grid work. On **Save** it mutates the passed `widget` object in place (writing `widget.styleConfig`, `widget.showTitle`, `widget.customTitle`, `widget.customIcon`) and emits `save` with the same object, so the parent can persist. The draft is a working copy; nothing on the `widget` changes until Save — Cancel / Esc / backdrop discard the draft.

## Usage

```vue
<template>
  <CnWidgetStyleEditorModal
    :show="showStyleEditor"
    :widget="activeWidget"
    :deletable="!activeWidget.compulsory"
    @close="showStyleEditor = false"
    @save="onStyleSave"
    @delete="onWidgetDelete" />
</template>

<script>
import { CnWidgetStyleEditorModal } from '@conduction/nextcloud-vue'

export default {
  components: { CnWidgetStyleEditorModal },
  data() {
    return { showStyleEditor: false, activeWidget: {} }
  },
  methods: {
    onStyleSave(widget) { /* persist widget.styleConfig + chrome fields */ },
    onWidgetDelete(widget) { /* remove the placement */ },
  },
}
</script>
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `show` | `Boolean` | `false` | Toggles visibility. Going `false → true` re-seeds the draft from `widget`. |
| `widget` | `{ styleConfig?, showTitle?, customTitle?, customIcon?, title? }` | — | The widget chrome being edited. Its `styleConfig` and chrome fields (`showTitle`, `customTitle`, `customIcon`) are mutated in place on Save. |
| `deletable` | `Boolean` | `true` | Whether to show the Delete button (`false` for compulsory widgets). |
| `tabbed` | `Boolean` | `false` | Split the window into a Content tab (the type's own form) and an Appearance tab; only when the type has a form. [`CnWidgetSettingsModal`](./cn-widget-settings-modal.md) turns it on with `layout="tabs"`. |
| `appearance` | `Boolean` | `true` | Offer the chrome (title, background, border, padding, header, icon). Off, or a type registered `noChrome`: only the type's form, and Save writes only `content`. Ignored for a type without a form. |
| `sectioned` | `Boolean` | `false` | One scrolling form with a Content and an Appearance heading (board LpConfigureWidget); only when the type has a form, and `tabbed` wins. [`CnWidgetSettingsModal`](./cn-widget-settings-modal.md) turns it on by default. |
| `title` | `String` | `''` | The window title; empty is "Customize widget". |
| `kicker` | `String` | `''` | A context line above the title, such as the page's name. |
| `fileUploadFn` | `Function` | `null` | Upload transport handed to the type's form (image and file fields), as on `CnAddWidgetModal`. |
| `calendarsFetcher` | `Function` | `null` | Calendar list loader handed to the type's form (calendar widgets), as on `CnAddWidgetModal`. |
| `languages` | `Object` | `null` | The page's languages `{ primary, available }`, as on `CnAddWidgetModal`: with more than one, a language switch, and the title and the form's texts edit one language at a time. |
| `dataContext` | `Object` | `null` | The page's object context `{ register, schema }`, as on `CnAddWidgetModal`: provided to the type form as `cnObjectContext`. Null keeps the context the window sits in. |
| `notices` | `Array` | `[]` | Non-fatal notices above the type form on Content, as on `CnAddWidgetModal`: `{ text, type?, id?, dismissible? }`. |
| `uploadFn` | `Function` | `null` | Upload transport for a custom icon (the icon browser's Upload). |
| `extraIconOptions` | `Array<{id, label, icon}>` | `[]` | Extra icon options appended to the built-in set (e.g. an app's own icon pack). `icon` may be an MDI path string OR a URL/absolute path (rendered as an `<img>`). |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `close` | — | Fired on Cancel, backdrop click, or Esc — never mutates the widget. |
| `save` | `widget` (object) | Fired on Save with the in-place-mutated `widget`. |
| `delete` | `widget` | Fired when the Delete button is clicked. Payload is the `widget`. |
| `dismiss-notice` | `id` or index | A notice's Dismiss was pressed; the host drops it. |

## Related

- [`CnAddWidgetModal`](./cn-add-widget-modal.md) — The add/edit-content companion modal.
