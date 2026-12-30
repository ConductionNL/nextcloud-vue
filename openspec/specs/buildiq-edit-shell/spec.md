# buildiq-edit-shell Specification

## Purpose

In-app editing of a manifest-rendered page: the orange Buildiq button in the page action row, the working copy it edits, the modals that change it and the delta it saves.

## Requirements

### Requirement: CnBuildiqEditButton renders only when Buildiq is available

The library SHALL provide a `CnBuildiqEditButton` component (deprecated alias `CnOpenBuildEditButton`) that renders a Conduction-orange (`var(--cn-buildiq-color, var(--c-orange-knvb, #f36c21))`) icon button bearing the bundled Buildiq glyph, and MUST render nothing when neither its `available` prop nor the injected `cnOpenBuildAvailable` is truthy. The component MUST NOT import Buildiq app code and MUST NOT call `useAppStatus` itself.

> @e2e exclude library component — covered by jest mount tests (`tests/components/CnBuildiqEditButton.spec.js`, `CnBuildiqSquare.spec.js`); e2e lands in a consuming app's suite

#### Scenario: Button is hidden when Buildiq is unavailable
- **WHEN** `CnBuildiqEditButton` is mounted with `available` false and no `cnOpenBuildAvailable` provided
- **THEN** it SHALL render no button into the DOM

#### Scenario: Button renders the orange Buildiq glyph when available
- **WHEN** `CnBuildiqEditButton` is mounted with `available` true
- **THEN** it SHALL render an icon button on the Conduction-orange ground
- **AND** the button SHALL display the bundled Buildiq glyph

#### Scenario: Without an editor the button is a link
- **WHEN** the button is available, has an `href` and no manifest editor is provided (an admin settings page)
- **THEN** it SHALL render a link to that `href` labelled "Edit in Buildiq" instead of the action menu

### Requirement: Buildiq availability is derived from useAppStatus without a role endpoint

The library SHALL provide a `useBuildiqEditAvailability()` composable (deprecated alias `useOpenBuildEditAvailability`) returning `{ available }`, a computed boolean that is true when `useAppStatus('buildiq')` or `useAppStatus('openbuild')` reports the app enabled. Because `OC.appswebroots` only lists apps reachable for the current user, enabled SHALL be treated as "this user may edit". The library SHALL NOT call a per-user role or permission endpoint to gate the button.

> @e2e exclude composable — unit-tested via jest (`tests/composables/useBuildiqEditAvailability.spec.js`)

#### Scenario: Availability true when Buildiq is reachable for the user
- **WHEN** `OC.appswebroots` contains the `buildiq` (or legacy `openbuild`) key
- **THEN** `available` SHALL be true

#### Scenario: Availability false when Buildiq is not reachable
- **WHEN** neither key is present and no capability is advertised
- **THEN** `available` SHALL be false
- **AND** no role or permission HTTP request SHALL be made

### Requirement: The button opens a page-local edit menu

When available with an editor, `CnBuildiqEditButton` SHALL open an action menu with an **Edit page / Save page** toggle, **Add widget…** (only on pages with widget grids, disabled unless editing), **Edit pages…**, **Edit menu…**, **Edit sidebar…**, **Edit actions…**, **Edit data…**, **Edit flows…**, and **Cancel** while editing. App-level editors (settings, setup, walkthrough, support) are not in this menu.

> @e2e exclude library component menu — covered by jest interaction tests (`tests/components/CnBuildiqEditButton.spec.js`)

#### Scenario: Edit/Save toggle reflects edit state
- **WHEN** the page is not in edit mode and the user opens the menu
- **THEN** the toggle item SHALL read "Edit page"
- **AND** activating it SHALL enter edit mode and the item SHALL then read "Save page"

#### Scenario: Add widget is disabled outside edit mode
- **WHEN** the menu is open on a page with a widget grid and the page is NOT in edit mode
- **THEN** the "Add widget…" item SHALL be disabled

#### Scenario: Add widget opens the widget modal in edit mode
- **WHEN** the page is in edit mode and the user activates "Add widget…"
- **THEN** the component SHALL open `CnAddWidgetModal`

### Requirement: useManifestEditor holds a base and a deep-cloned working copy with dirty tracking

The library SHALL provide `useManifestEditor(baseRef, options)` returning `{ editing, working, dirty, source, snapshot, enter, cancel, save }`. `enter()` SHALL deep-clone the base (structuredClone with a JSON fallback) into `working` and set `editing`, leaving the base untouched. `dirty` SHALL be true only when `working` differs from the base. `source` SHALL be `working` while editing and the base otherwise; grid and modal edits apply to `working` only.

> @e2e exclude composable state — unit-tested via jest (`tests/composables/useManifestEditor.spec.js`)

#### Scenario: Entering edit mode clones without mutating base
- **WHEN** edit mode is entered and the working copy is changed
- **THEN** the base manifest SHALL be unchanged

#### Scenario: Dirty reflects working-vs-base difference
- **WHEN** the working copy equals the base
- **THEN** `dirty` SHALL be false
- **AND** after one change it SHALL be true

### Requirement: Save computes a delta via diffManifest and discards on cancel

`save()` SHALL compute `diffManifest(base, working)`, hand it to the injected persist function (CnAppRoot's `persistManifestDelta`) or emit it as `save`, and on success adopt the working copy as the new base and leave edit mode. `cancel()` SHALL discard the working copy and leave edit mode.

> @e2e exclude composable state — unit-tested via jest (`tests/composables/useManifestEditor.spec.js`)

#### Scenario: Save emits the minimal delta
- **WHEN** the user saves after relabelling one menu entry
- **THEN** the persisted delta SHALL be `diffManifest(base, working)`
- **AND** `mergeManifestDelta(base, delta)` SHALL deep-equal the working copy

#### Scenario: Cancel discards the working copy
- **WHEN** the user cancels with unsaved changes
- **THEN** the rendered source SHALL return to the base and `editing` SHALL be false

### Requirement: Edit modals change only the working copy

`CnEditMenuModal` (menu entries and their children) and `CnEditSidebarModal` (the active page's sidebar tabs and visibility), under `src/dialogs/`, SHALL mutate only the working manifest and SHALL label every select for assistive technology.

> @e2e exclude library dialogs — covered by `tests/dialogs/CnEditMenuModal.spec.js` and `CnEditSidebarModal.spec.js`

#### Scenario: Relabelling a menu entry mutates only the working copy
- **WHEN** the user relabels a menu entry in `CnEditMenuModal`
- **THEN** the working manifest's entry SHALL carry the new label and the base SHALL not

#### Scenario: Hiding a sidebar tab mutates only the working copy
- **WHEN** the user hides a sidebar tab in `CnEditSidebarModal`
- **THEN** the working page's sidebar config SHALL hide it and the base SHALL not

### Requirement: The edit button sits in the page's own action row

When CnAppRoot provides `cnManifestEditor` and `cnOpenBuildAvailable`, `CnDashboardPage`, `CnDetailPage` and `CnIndexPage` SHALL render `CnBuildiqEditButton` inline with their header buttons, and `CnPageRenderer` SHALL render it on a page with no renderable body so a new page is always editable. When Buildiq is unavailable the pages SHALL render as before.

> @e2e exclude library wiring — covered by `tests/components/CnPageRendererLiveEdit.spec.js`, `CnPageRendererEditTarget.spec.js`, `CnDashboardPageBuildiqLayout.spec.js`

#### Scenario: No behaviour change when Buildiq is unavailable
- **WHEN** Buildiq is not reachable for the user
- **THEN** no edit button SHALL render and the page SHALL render from the base manifest
