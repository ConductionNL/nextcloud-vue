# CnAddWidgetModal

Unified, isolated host (ADR-004) for both the **add a dashboard widget** and **edit a dashboard widget** flows. The modal does NO API and NO grid work itself — it emits `submit({ type, content })` for the parent to persist. Per-type fields live in sub-form components registered in the shared [`dashboardWidgetRegistry`](../utilities/dashboard-widget-registry.md): the modal renders a type `<select>` from [`listWidgetTypes()`](../utilities/list-widget-types.md) and mounts the active type's sub-form via [`getWidgetTypeEntry()`](../utilities/get-widget-type-entry.md). State is owned by the [`useWidgetForm`](../utilities/composables/use-widget-form.md) composable.

## Usage

```vue
<template>
  <CnAddWidgetModal
    :show="showAddWidget"
    :preselected-type="deepLinkType"
    :editing-widget="editingWidget"
    @close="showAddWidget = false"
    @submit="onWidgetSubmit" />
</template>

<script>
import { CnAddWidgetModal } from '@conduction/nextcloud-vue'

export default {
  components: { CnAddWidgetModal },
  data() {
    return { showAddWidget: false, deepLinkType: null, editingWidget: null }
  },
  methods: {
    onWidgetSubmit({ type, content }) {
      // Persist the new/edited placement into your manifest delta.
      this.showAddWidget = false
    },
  },
}
</script>
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `show` | `Boolean` | `false` | Toggles visibility. Going `false → true` triggers `resetForm()` (create mode) or `loadEditingWidget()` when `editing-widget` is set. |
| `preselected-type` | `String` | `null` | When set, the type `<select>` is hidden and the form opens directly on this type (toolbar deep-links). |
| `initial-type` | `String` | `null` | Create mode only: the form opens on this type, and the type `<select>` stays visible so the user can still change it. Use it when your own picker already asked which kind of widget. An unknown type falls back to the first type; `preselected-type` wins when both are set. |
| `type-select` | `Boolean` | `true` | Whether the user may choose the type inside the modal. Pass `false` when your own picker chose the type before opening (board LpWidgetInstellen): the type `<select>` then never shows, also with `initial-type`. |
| `kicker` | `String` | `''` | A short line above the title, e.g. the name of the dashboard the widget is set up on. |
| `editing-widget` | `{ type: string, content: object }` \| `null` | `null` | When set, the modal opens in edit mode: the type select is hidden (placement type is immutable) and the sub-form is pre-filled from `editingWidget.content`. Must expose `type` and `content`. The Appearance chrome is also seeded from it (`showTitle` / `customTitle` / `customIcon` / `styleConfig.backgroundColor`, falling back to `content`). |
| `upload-fn` | `Function` \| `null` | `null` | Optional upload transport for the Appearance icon picker: `async (dataUrl: string) => ({ url })` — the icon picker reads the chosen file to a data URL and hands *that* to this function. When null, the icon picker embeds the uploaded image as a data URL (same-origin, CSP-safe). |
| `file-upload-fn` | `Function` \| `null` | `null` | Optional raw-file upload transport forwarded to the active sub-form as its `file-upload-fn`: `async (file: File) => ({ url })`. A separate prop from `upload-fn` (icon picker, data URL) so the File-typed transport can never reach a sub-form expecting a data URL (e.g. the header form). Sub-forms such as the image widget defer the upload to submit and hand over the raw `File`; the modal awaits the sub-form's `commit()` before emitting `submit`. |
| `notices` | `Array<{ text, type?, id?, dismissible? }>` | `[]` | Non-fatal notices about the widget, shown as note cards above its form: what the host found about its configuration, such as a filter dimension the dashboard does not publish. `type` is `warning` (default), `info`, `error` or `success`. A `dismissible` notice has a Dismiss button that emits `dismiss-notice` with its `id` (its index without one); the host drops it from `notices`. A `notices` slot in the same place takes anything richer. |
| `languages` | `{ primary: string, available: string[] }` \| `null` | `null` | The dashboard's languages. With more than one, the window shows the switch "Language of the texts" above Content, and every translatable text field edits the chosen language. See [Texts in more than one language](#texts-in-more-than-one-language). |

The window follows board LpWidgetInstellen and uses the `CnDialog` shell: the
`kicker` above a left-aligned title "Set up widget: \{type\}" (the same in create
and edit mode) with the close button on the title's line, the per-type sub-form
in a **Content** section, then one shared **Appearance** section (Title and
Colour (`CnColorPicker`) side by side from a 720 px browser window, Icon
(`CnIconBrowser`), then the Show title switch), an optional **Preview** section,
and a Cancel / Save footer. A registry entry that declares `ownsTitle`,
`ownsBackground` or `ownsIcon` draws that control in its own form, so Appearance
leaves it out. A registry entry that sets `preview: true` gets the Preview
section: its renderer is drawn with the current `content` and `preview` set, so
it shows sample content and sends no request. The `preview` slot (slot props
`type`, `content`, `chrome`) replaces the drawn preview. The chosen
chrome rides alongside the content in the submit payload (see below).

## Texts in more than one language

A widget text, such as a title, a button label or a link name, holds a plain string or a language map:
`{ nl: 'Wachttijd KCC', en: 'KCC waiting time' }`. A plain string is the value of the primary language. Each
registry entry lists its translatable content paths in `translatable` (`title`, `cta.label`, `links[].label`), and
the chrome title is translatable on every type that has chrome.

Pass `languages` to switch it on:

```vue
<CnAddWidgetModal
  :show="open"
  :editing-widget="placement"
  :languages="{ primary: 'nl', available: ['nl', 'en'] }"
  @submit="save" />
```

With more than one language the window draws the switch from board LpWidgetInstellen: the primary marked as
"primary language", every other language with how many of this widget's texts it has ("1 of 2"). The arrow keys move
between the languages. The switch changes only which language the text fields edit; the source, colour and every
other control stay the same for every language. In another language than the primary, a filled field shows the
primary text under it and an empty one says that readers in that language see the primary text. The preview draws
the chosen language. On Save the content and the chrome carry the maps; a text with only the primary value stays a
plain string.

A hand-written form edits a translatable text with [`CnTranslatableTextField`](./cn-translatable-text-field.md)
instead of `NcTextField`. Outside a window with languages it is a plain field. A renderer gets plain strings: a host
provides the reader's language as `cnWidgetReaderLanguage` (`{ language, primary }`), and `CnDashboardPage` and
`CnWidgetWrapper` resolve every declared text with `resolveWidgetText` (the reader's language, then the primary, then
the first filled value).

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `close` | — | Fired on the cancel button, backdrop click, or Esc key. |
| `cancel` | — | Fired by the footer's Cancel button alone, just before `close`; the close button, backdrop and Escape fire only `close`. A host uses it to go back where the window came from (launchpad#3500). |
| `submit` | `{ type, content, chrome: { showTitle, customTitle, customIcon, backgroundColor } }` | Fired with the assembled payload (content + Appearance chrome) for the parent to persist. When the active sub-form exposes an async `commit()` (e.g. the image widget uploads its pending file), the modal awaits it first — a commit failure keeps the modal open and suppresses this event. |
| `dismiss-notice` | `string \| number` | Fired with a dismissible notice's `id` (its index without one) when the reader chooses Dismiss. |

## Related

- [`dashboardWidgetRegistry`](../utilities/dashboard-widget-registry.md) — Where per-type sub-forms and renderers are registered.
- [`useWidgetForm`](../utilities/composables/use-widget-form.md) — The form-state composable backing this modal.
