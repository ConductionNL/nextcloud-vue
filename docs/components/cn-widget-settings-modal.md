# CnWidgetSettingsModal

The one settings window for a placed widget in every Conduction widget builder (hydra change `shared-page-editor-kit`,
board LpConfigureWidget). It is one scrolling form, as the board draws it: under **Content** the widget type's own form
from the [`dashboardWidgetRegistry`](../utilities/dashboard-widget-registry.md), under **Appearance** the shared chrome:
title, background, border, padding, header and icon. Under **Preview** (the board's Voorbeeld) the widget is drawn with the draft, for a type whose registry entry sets `preview` (its renderer draws under the `preview` prop and sends no request). `layout="tabs"` puts the two on tabs instead. A type without a
form shows the appearance alone, without headings or tabs.

It is the full face of [`CnWidgetStyleEditorModal`](./cn-widget-style-editor-modal.md), which keeps working as it
was for apps that still use it.

## Import

```js
import { CnWidgetSettingsModal } from '@conduction/nextcloud-vue'
```

## Usage

```vue
<CnWidgetSettingsModal
  :open="editing !== null"
  :widget="editing"
  :page-name="dashboard.name"
  @save="savePlacement"
  @delete="askRemoval"
  @close="editing = null" />
```

Save writes the draft onto `widget` (`content`, `styleConfig`, `showTitle`, `customTitle`, `customIcon`) and emits
`save` with it. A form whose `validate()` returns errors blocks Save, leaves the widget untouched and brings the form back into view (with `layout="tabs"`: opens the Content tab). Cancel never changes
the widget.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `open` | `boolean` | `false` | Whether the window is open. Opening re-seeds the draft (with `layout="tabs"`: on the Content tab). |
| `layout` | `'sections'` \| `'tabs'` | `'sections'` | `sections`: one scrolling form with a Content and an Appearance heading (board LpConfigureWidget). `tabs`: the two on tabs. |
| `widget` | `object` | required | The placed widget: `type`, `content`, `styleConfig` and the chrome fields. |
| `pageName` | `string` | `''` | The page the widget is on, shown above the title. |
| `title` | `string` | `'Widget settings'` | The window title. |
| `appearance` | `boolean` | `true` | Offer the Appearance part (the chrome). Off for a host that stores only the type's content (portaliq's pages), and never shown for a type registered `noChrome` (as on `CnAddWidgetModal`): the window shows the type's form alone and Save writes only `content`. Ignored for a type without a form. |
| `deletable` | `boolean` | `true` | Whether to offer Delete. |
| `fileUploadFn` | `Function` | `null` | Upload transport handed to the type's form (image and file fields). |
| `calendarsFetcher` | `Function` | `null` | Calendar list loader handed to the type's form (calendar widgets). |
| `languages` | `object` | `null` | The page's languages `{ primary, available }`: with more than one, a language switch, and the title and the form's texts edit one language at a time. |
| `dataContext` | `object` | `null` | The page's object context `{ register, schema }`, provided to the form as `cnObjectContext` so a data form loads that schema. Null keeps the surrounding context. |
| `notices` | `Array` | `[]` | Non-fatal notices above the type form on Content, as on `CnAddWidgetModal`: `{ text, type?, id?, dismissible? }`, `type` `warning` (default), `info`, `error` or `success`. |
| `uploadFn` | `Function` | `null` | Upload transport for a custom icon. |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `save` | the widget | Save, after the draft is written onto it. |
| `delete` | the widget | Delete. |
| `dismiss-notice` | the notice's `id`, or its index | A notice's Dismiss; the host drops it from `notices`. |
| `close` | none | Cancel, Escape or the close button. |
