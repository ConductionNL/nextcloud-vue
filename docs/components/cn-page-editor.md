# CnPageEditor

The one page editor of every Conduction widget builder: launchpad dashboards, buildiq app pages and portaliq site
pages (hydra change `shared-page-editor-kit`, board LpEdit). It shows a `cnPage` v1 (see
[`toCnPage`](../utilities/to-cn-page.md)) on [`CnDashboardGrid`](./cn-dashboard-grid.md) and, in edit mode, the edit
bar: the draft pill with the number of unsaved changes, the columns, Add widget
([`CnWidgetPicker`](./cn-widget-picker.md)), page settings, Undo and Redo, Cancel and Save. Each widget gets a
menu with Configure ([`CnWidgetSettingsModal`](./cn-widget-settings-modal.md)), Duplicate and Remove
([`CnRemoveWidgetDialog`](./cn-remove-widget-dialog.md)). Leaving with changes asks Save changes?
([`CnPageLeaveDialog`](./cn-page-leave-dialog.md)).

Changes stay a draft until Save. The editor stores nothing: it emits `save` with the new page, the host persists it
and ends edit mode. The host renders each widget in the `#widget` slot and supplies the catalog; nothing else is app
code.

The edit bar is `CnPageEditBar` (board LpEdit), with undo and redo.

## Import

```js
import { CnPageEditor, toCnPage, fromCnPage } from '@conduction/nextcloud-vue'
```

## Usage

```vue
<CnPageEditor
  v-model:editing="editing"
  :page="page"
  :page-name="dashboard.name"
  :catalogue="ncDashboardCards"
  :saving="saving"
  show-settings
  @settings="openDashboardSettings"
  @save="persist">
  <template #widget="{ item }">
    <MyWidgetRenderer :widget="item" />
  </template>
</CnPageEditor>
```

```js
async persist(page) {
  this.saving = true
  await api.saveDashboard(fromCnPage(page, 'launchpad'))
  this.page = page
  this.saving = false
  this.editing = false
}
```

A new widget lands at the bottom of the page at its type's `defaultSize`, with the registry type's `defaultContent`
(or what `contentFor(item)` returns). Changing the columns narrows every widget to fit.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `page` | `object` | required | The page as `cnPage` v1: `{ version, columns, widgets }`. |
| `editing` | `boolean` | `false` | Edit mode (`v-model:editing`). Entering it starts a fresh draft. |
| `pageName` | `string` | `''` | The page's name, shown above the windows' titles. |
| `columnChoices` | `number[]` | `[6, 8, 12]` | The column counts the edit bar offers; one or none hides the choice. |
| `cellHeight` | `number` | `80` | The grid's row height in pixels. |
| `minHeight` | `number` | `null` | The fewest rows a widget may be resized to; empty keeps the grid's own (2). A widget stored shorter than this is always drawn at its stored height (a one-row heading stays one row): the editor turns on the grid's `keepStoredHeight`, which `gridProps` may switch off. |
| `gridProps` | `object` | `{}` | More options for the grid, passed on to `CnDashboardGrid` as they are (`margin`, `float`, `fillHeight`, `columnOpts`, `cellHeightCssVar`, `itemKey`, `itemLabel`), so a host keeps the look of its own grid. The editor's own `layout`, `editable`, `columns` and `cellHeight` win. |
| `canRemove` | `(widget) => boolean` | `null` | Whether a widget may be removed (a compulsory widget may not); without it every widget may. A widget that may not has no Remove in its menu and no Delete in its settings window. |
| `catalogue` | `Array` | `[]` | The app's own `CnWidgetPicker` cards, after the registry's. |
| `host` | `String` | `''` | `public` greys the widgets an anonymous host may not mount. |
| `includeRegistry` | `boolean` | `true` | Include the registry's widget types in the add-widget window. |
| `surface` | `string` | `'app-dashboard'` | The page's surface. |
| `kinds` | `Array` | `null` | The kinds of the add-widget window. |
| `sections` | `Array` | `null` | The headings of the add-widget window. |
| `showSettings` | `boolean` | `false` | Show the page settings button; it emits `settings`. |
| `settingsLabel` | `string` | `''` | The page settings button's label; empty is "Page settings". |
| `saving` | `boolean` | `false` | Whether the host is saving; Save is disabled meanwhile. |
| `contentFor` | `Function` | `null` | `(item) => content` for a new widget; default the registry type's `defaultContent`. |
| `embedded` | `boolean` | `false` | For a host that saves the page itself (the bar is `CnPageEditBar` with `showDraft` off) (buildiq's page designer): no draft pill, Cancel or Save; every change, undo and redo included, is emitted as `change`; a new `page` from the host replaces the draft when it differs. |
| `hostAdds` | `boolean` | `false` | The host places a picked card itself (a form first, a block of several widgets): the choice is emitted as `add` and the editor adds nothing. |
| `hostConfigures` | `boolean` | `false` | The host edits a widget's settings in its own form: Configure emits `configure` and opens no window. |
| `dataContext` | `object` | `null` | The data the configured widget reads, handed to `CnWidgetSettingsModal`. |
| `maxDepth` | `number` | `3` | How many levels deep widgets may nest. A widget added into a holder sits one level below it; at the limit the picker leaves Container and Tabs out. |
| `holderColumns` | `number` | `4` | The columns of a holder's inner grid, as `CnContainerWidget` draws it. |
| `bar` | `boolean` | `true` | Draw the edit bar. Off, the host draws its own bar (launchpad) and drives the editor through its methods `undo()`, `redo()`, `openPicker()` and the `history` event. |
| `widgetMenu` | `boolean` | `true` | Draw each widget's menu (Configure, Duplicate, Remove) in edit mode. Off, the host's widget content carries its own menu. |
| `hostHistory` | `boolean` | `false` | Embedded: a page the host changed itself (a widget it added, duplicated or removed) is an undoable step instead of a new starting point. |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `save` | `cnPage` | Save, or Save in the leave question. |
| `update:editing` | `false` | Cancel without changes, or Do not save. |
| `change` | `cnPage` | Every change to the draft, undo and redo included. |
| `add` | `{ card, spot, holderId? }` | With `hostAdds`: the card picked or dropped, and the spot `{ x, y, w, h, makeRoom }`; `holderId` when it goes into a holder (then the spot is on the holder's inner grid). |
| `configure` | `object` | With `hostConfigures`: a copy of the widget Configure was chosen on. |
| `settings` | none | The page settings button. |
| `history` | `{ canUndo, canRedo, changes }` | What undo and redo can do now; for a host that draws its own bar. Emitted on mount and whenever it changes. |

Ctrl+Z undoes and Ctrl+Shift+Z or Ctrl+Y redo while the page is in edit mode, except while typing in a field.

## Embedded in a host that saves

```vue
<CnPageEditor
  :page="bodyPage"
  :editing="true"
  embedded
  host-adds
  :column-choices="[]"
  @change="onPageChange"
  @add="openTheTypeForm" />
```

The host keeps the page: it converts each `change` back to its own format and passes the result in as `page` again.

## Slots

| Slot | Props | Description |
|------|-------|-------------|
| `widget` | `{ item, editing, addInto }` | The widget's content. `addInto()` opens Add widget for this holder: call it on a container's or tabs' `add-child`. |

## Adding into a container or tabs

```vue
<CnPageEditor :page="page" v-model:editing="editing" @save="store">
  <template #widget="{ item, editing, addInto }">
    <CnContainerWidget
      v-if="item.type === 'container'"
      :content="item.content"
      :edit-mode="editing"
      @add-child="addInto()" />
    <MyWidget v-else :item="item" />
  </template>
</CnPageEditor>
```

The picker opens titled "Add to: \<holder>", on the holder's inner grid; the chosen card lands in the holder's `content.placements` in the draft, as one undo step. Cancel adds nothing. A drag from that picker is not offered (it would place on the page).
