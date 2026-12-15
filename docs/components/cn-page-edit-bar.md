# CnPageEditBar

The bar over a page in edit mode (board **LpEdit**), shared by every Conduction widget builder (hydra change `shared-page-editor-kit`). It names the page being edited and holds the draft pill ("Draft · n changes" or "No changes"), the column choice, Add widget, page settings, optional undo and redo, Cancel and Save. Moved from launchpad's `DashboardEditBar`, so launchpad, buildiq and portaliq draw the same bar.

The bar stores and decides nothing: every control emits and the host acts.

## Import

```js
import { CnPageEditBar } from '@conduction/nextcloud-vue'
```

## Usage

```vue
<CnPageEditBar
  :page-name="dashboard.name"
  :columns="dashboard.gridColumns"
  :change-count="draftChanges"
  :saving="saving"
  show-settings
  :settings-label="t('myapp', 'Dashboard settings')"
  @set-columns="setColumns"
  @add-widget="openPicker"
  @open-settings="openSettings"
  @cancel="cancel"
  @save="save"
  @leave="leaveEditMode"
  @dock="menuDock = $event" />
```

A host that saves the page itself (an editor embedded in a larger form) sets `:show-draft="false"`: no pill, Cancel or Save.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `pageName` | `string` | `''` | The page's name, in "You are editing \{name}". |
| `title` | `string` | `''` | The bar's title; default "You are editing \{name}". |
| `toolbarLabel` | `string` | `''` | The toolbar's accessible name; default "Edit page". |
| `columns` | `number` | `12` | The page's current number of grid columns. |
| `columnChoices` | `number[]` | `[6, 8, 12]` | The column counts offered; one entry or none hides the choice. |
| `showSettings` | `boolean` | `false` | Show the page settings button. |
| `settingsLabel` | `string` | `''` | The page settings button's label; default "Page settings". |
| `changeCount` | `number` | `0` | The number of changes in the draft, for the pill and Save. |
| `saving` | `boolean` | `false` | Whether a Save is under way; Save is disabled meanwhile. |
| `showDraft` | `boolean` | `true` | Show the draft pill, Cancel and Save. |
| `undoable` | `boolean` | `false` | Show undo and redo. |
| `canUndo` | `boolean` | `false` | Whether there is a change to undo. |
| `canRedo` | `boolean` | `false` | Whether there is an undone change to redo. |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `set-columns` | `number` | A column count was chosen. |
| `add-widget` | none | Add widget was pressed. |
| `open-settings` | none | The page settings button was pressed. |
| `undo` / `redo` | none | Undo or redo (with `undoable`). |
| `cancel` | none | Cancel was pressed. |
| `save` | none | Save was pressed. |
| `leave` | none | Escape inside the bar. |
| `dock` | `HTMLElement \| null` | The bar's dock element on mount, `null` on unmount: a host may move a page menu into it so a floating menu never covers Save. |

## Slots

| Slot | Description |
|------|-------------|
| `end` | After Save: the host's own controls. |

## Theming

The bar runs in the deep brand colour, `var(--color-primary-element-hover)` (an NL Design theme names it its primary hover colour). A host fits it to its page with CSS variables on an ancestor:

| Variable | Default |
|----------|---------|
| `--cn-page-edit-bar-background` | `var(--color-primary-element-hover, var(--color-primary-element))` |
| `--cn-page-edit-bar-hover-background` | `var(--color-primary-element)`, behind a hovered or focused button or column that is not selected |
| `--cn-page-edit-bar-margin` | `0 0 16px` |
| `--cn-page-edit-bar-padding` | `12px 28px` |
| `--cn-page-edit-bar-padding-narrow` | `12px 16px` (at 640 px and below) |
