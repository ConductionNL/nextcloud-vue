# cn-widget-library Specification

## Purpose

TBD - created by archiving change links-text-card-description-line-height. Update Purpose after archive.

## Requirements

### Requirement: A text-card links widget takes its description line height from a CSS variable
CnLinksWidget's `text-card` layout MUST read the line height of a link's description from
`--cn-links-widget-text-card-description-line-height`, 1.4 when unset.

#### Scenario: A placement asks for descriptions at the normal line height
- GIVEN a links widget with `linkLayout: text-card` whose placement sets the variable to `normal`
- WHEN a description wraps to two lines
- THEN each line is drawn at the normal line height of its 13px font

#### Scenario: A placement does not set it
- GIVEN a links widget with `linkLayout: text-card` and no such variable
- THEN the description keeps its 1.4 line height, as before

### Requirement: A text-card links widget takes its line height and label colour from CSS variables
CnLinksWidget's `text-card` layout MUST read the line height of its label and description from
`--cn-links-widget-text-card-line-height` and its label colour from `--cn-links-widget-text-card-label-color`, both
inheriting when unset.

#### Scenario: A placement asks for compact cards with dark titles
- GIVEN a links widget with `linkLayout: text-card` whose placement sets the line height to `normal` and the label colour
  to `var(--color-main-text)`
- WHEN it renders on a theme that colours every link
- THEN each label is drawn in the main text colour at the normal line height

#### Scenario: A placement sets neither
- GIVEN a links widget with `linkLayout: text-card` and no such variables
- THEN the label keeps the link colour and the inherited line height, as before

### Requirement: A people widget's presence line can be worded by its placement
CnPeopleWidget MUST word its presence line with `content.presenceSummaryText` when that is a non-blank text, replacing
`{present}` and `{total}`, both over the list and in the header note; otherwise it MUST keep "{present} of {total}
present".

#### Scenario: A team strip with its own wording
- GIVEN a people widget with presenceSummary true and presenceSummaryText "{total} collega's, {present} aanwezig"
- WHEN 9 of 11 listed colleagues are present
- THEN the presence line reads "11 collega's, 9 aanwezig"

#### Scenario: No wording given
- GIVEN a people widget with presenceSummary true and no presenceSummaryText
- THEN the presence line reads "9 of 11 present", as before

### Requirement: Shared dashboard widget registry

The library SHALL export a shared dashboard widget registry as `dashboardWidgetRegistry` plus the helpers `registerDashboardWidget(type, entry)`, `getWidgetTypeEntry(type)`, `listWidgetTypes()`, and `getDefaultContent(type)`, mapping each widget `type` string to a `{ renderer, form, defaultContent, displayName, icon, requires? }` descriptor that is the single source of truth for catalog widget types.

#### Scenario: List form-bearing types
- **WHEN** `listWidgetTypes()` is called
- **THEN** it returns only the registry keys whose entry has a non-null `form` component, so the Add-widget picker never offers a type the user cannot configure

#### Scenario: Look up a known type
- **WHEN** `getWidgetTypeEntry('label')` is called
- **THEN** it returns the `label` descriptor with its `renderer`, `form`, `defaultContent`, `displayName`, and `icon`

#### Scenario: Look up an unknown type
- **WHEN** `getWidgetTypeEntry('does-not-exist')` is called
- **THEN** it returns `null` so the caller can fall back gracefully

#### Scenario: Default content is a fresh copy
- **WHEN** `getDefaultContent('text')` is called twice
- **THEN** each call returns a fresh object copy so a caller mutating one result does not pollute the registry defaults or another caller's content

### Requirement: Consumer apps can extend and override the registry

The registry SHALL let a consuming app add a new widget type or override a built-in one via `registerDashboardWidget(type, entry)`, and a registration on an existing key SHALL overwrite the prior entry (last-registration-wins) while emitting a development warning that names the overwritten type.

#### Scenario: App registers a new type
- **WHEN** an app calls `registerDashboardWidget('my-app-chart', { renderer, form, defaultContent, displayName, icon })`
- **THEN** `getWidgetTypeEntry('my-app-chart')` returns that entry and `listWidgetTypes()` includes it (because it has a form)

#### Scenario: App overrides a built-in type
- **WHEN** an app calls `registerDashboardWidget('label', customEntry)` where `label` already exists
- **THEN** the registry stores `customEntry`, subsequent lookups return it, and a `console.warn` naming `label` is emitted to flag the override

### Requirement: CnAddWidgetModal hosts the type picker and per-type sub-form

The library SHALL provide `CnAddWidgetModal` as an isolated modal under `src/dialogs/` that renders a type `<select>` (filtered to `listWidgetTypes()`), mounts the active type's sub-form via `<component :is>`, and emits `submit({ type, content })` for the parent to persist, performing NO API and NO grid operations itself.

#### Scenario: Create mode shows the type picker
- **WHEN** `CnAddWidgetModal` opens with no `editingWidget` and no `preselectedType`
- **THEN** the type `<select>` is shown listing only form-bearing types and the first available type's sub-form is mounted

#### Scenario: Submit emits the assembled payload
- **WHEN** the active sub-form is valid and the user clicks the submit button
- **THEN** the modal emits `submit` with `{ type, content }` assembled from the active sub-form, and makes no API or grid call

#### Scenario: Cancel and Esc are non-destructive
- **WHEN** the user clicks Cancel, clicks the backdrop, or presses Esc
- **THEN** the modal emits `close` and never emits `submit`

### Requirement: CnAddWidgetModal preserves the validate and disabled-submit lifecycle

The modal SHALL keep the submit button disabled while the active sub-form's `validate()` returns errors, surface the first non-sentinel error as the button title, and re-evaluate validity on every sub-form `update:content` event.

#### Scenario: Submit disabled while invalid
- **WHEN** the active sub-form's `validate()` returns a non-empty error array
- **THEN** the submit button is disabled and its title shows the first error (the internal `__no-active-form__` sentinel is hidden from the user)

#### Scenario: Submit enables when valid
- **WHEN** the user edits the sub-form until `validate()` returns an empty array
- **THEN** the submit button becomes enabled on the next input event

### Requirement: CnAddWidgetModal preselected-type and edit-mode lifecycle

The modal SHALL hide the type `<select>` when a `preselectedType` is supplied or when an `editingWidget` is supplied, open directly on that type, pre-fill the sub-form from `editingWidget.content` in edit mode, and flip its title and submit label between Add and Save/Edit accordingly.

#### Scenario: Preselected type hides the picker
- **WHEN** the modal opens with `preselectedType: 'tile'`
- **THEN** the type `<select>` is hidden and the `tile` sub-form is mounted directly

#### Scenario: Initial type keeps the picker
- **WHEN** the modal opens in create mode with `initialType: 'tile'` and no `preselectedType`
- **THEN** the `tile` sub-form is mounted and the type `<select>` stays visible with `tile` chosen, so the user can still switch type
- **AND** an `initialType` that is not a registered form-bearing type falls back to the first available type, and `preselectedType` wins when both are set

#### Scenario: Edit mode pre-fills and relabels
- **WHEN** the modal opens with an `editingWidget` of type `header`
- **THEN** the type `<select>` is hidden, the `header` sub-form is pre-filled by merging `editingWidget.content` over the registry defaults, the title reads "Edit Widget", and the submit label reads "Save"

#### Scenario: Switching type resets the sub-form
- **WHEN** the user changes the type `<select>` in create mode
- **THEN** the sub-form is torn down and remounted with the new type's default content, discarding any in-progress input from the previous type

### Requirement: useWidgetForm composable manages shared form state

The library SHALL export the `useWidgetForm` composable that owns reactive `{ type, content, editingWidget }` state and exposes `resetForm(type)`, `loadEditingWidget(widget)`, `validate(subFormRef)`, and `assembleContent(subFormRef)`.

#### Scenario: resetForm seeds defaults
- **WHEN** `resetForm('label')` is called
- **THEN** state `type` becomes `label`, `content` becomes a fresh copy of the `label` default content, and `editingWidget` is cleared

#### Scenario: loadEditingWidget merges over defaults
- **WHEN** `loadEditingWidget(widget)` is called for a persisted placement missing a newer config key
- **THEN** state `content` is the registry defaults merged under `widget.content`, so missing keys get sensible defaults

#### Scenario: validate forwards to the active sub-form
- **WHEN** `validate(subFormRef)` is called and `subFormRef` has no `validate()` method
- **THEN** it returns the `['__no-active-form__']` sentinel so the modal stays in a safe disabled state during transient sub-form swaps

#### Scenario: assembleContent prefers the sub-form getter
- **WHEN** `assembleContent(subFormRef)` is called and the sub-form exposes an `assembledContent` getter
- **THEN** it returns `{ type, content }` built from that getter, otherwise it falls back to the composable's own `state.content`

### Requirement: Widget sub-editors move to the library

The library SHALL export the `CnMenuItemEditor`, `CnTextTableEditor`, and `CnNcWidgetGridPicker` sub-editor components used by the menu, text, and nc-widget forms respectively, with their input/output contracts preserved.

#### Scenario: Menu form uses the menu item editor
- **WHEN** `CnMenuWidgetForm` edits a menu's items
- **THEN** it composes `CnMenuItemEditor` and the resulting `items[]` shape is unchanged from the LaunchPad original

#### Scenario: Text form uses the table editor
- **WHEN** a `text` widget is switched to table mode
- **THEN** `CnTextTableEditor` produces the same `tableData` shape the renderer reads

### Requirement: Portable content widgets move with config schemas intact

The library SHALL move the twelve app-coupling-free content widgets — label, text, image, link, divider, header, quicklinks, video, container, tile, menu, and links — to `Cn<Name>Widget` renderers and `Cn<Name>WidgetForm` forms, registered in the shared registry with their original `type` keys and `defaultContent` shapes unchanged, usable in any app with no app dependency.

#### Scenario: Label widget renders and is configurable anywhere
- **WHEN** any consuming app renders a `label` placement and opens it in `CnAddWidgetModal`
- **THEN** `CnLabelWidget` renders the text with `{ text, fontSize, color, backgroundColor, fontWeight, textAlign }` and `CnLabelWidgetForm` edits exactly that shape

#### Scenario: Text widget defaults to markdown and keeps legacy HTML
- **WHEN** a new `text` placement is created and a legacy placement without `contentMode` is rendered
- **THEN** the new one defaults to `contentMode: 'markdown'` (with optional `tableMode`/`tableData`) and the legacy one renders through the HTML branch, config schema unchanged

#### Scenario: Container hosts a recursive sub-grid
- **WHEN** a `container` placement holds child placements in `content.placements[]`
- **THEN** `CnContainerWidget` renders them through an inner grid, with no app-specific dependency

#### Scenario: Tile widget reads new and legacy shapes
- **WHEN** a `tile` placement created via the inline `content.{...}` shape and one carrying legacy flat `tile*` columns are both rendered
- **THEN** `CnDashTileWidget` renders both without a migration step (the `tile` type is named `CnDashTileWidget` / `CnDashTileWidgetForm` because `CnTileWidget` is the library's existing quick-access tile)

#### Scenario: Remaining portable widgets register unchanged
- **WHEN** image, link, divider, header, quicklinks, video, menu, and links placements are rendered and edited in any app
- **THEN** each resolves to its `Cn<Name>Widget` / `Cn<Name>WidgetForm` pair with its original `defaultContent` shape and no app coupling

#### Scenario: News stays with LaunchPad
- **WHEN** a consuming app looks for a `news` (RSS/Atom) widget in the library
- **THEN** there is none: the feed is fetched server-side through LaunchPad's own endpoint, which a library renderer cannot reach, so LaunchPad keeps and registers `news` itself

### Requirement: NC-integration-coupled widgets degrade gracefully

The library SHALL move the four Nextcloud-app-coupled widgets — files (Files), people (Contacts), calendar (NC Calendar), and nc-widget (NC Dashboard API bridge) — documenting the required Nextcloud app for each, loading Nextcloud helpers via the peer-dependency `@nextcloud/*` modules only, and rendering an empty or disabled state (never a hard error) when the backing app or endpoint is absent.

#### Scenario: Files widget without Files data
- **WHEN** `CnFilesWidget` is configured but the Files endpoint returns no result or is unavailable
- **THEN** it renders an empty/disabled state and does not throw

#### Scenario: People widget documents Contacts dependency
- **WHEN** `CnPeopleWidget` is used
- **THEN** its docs name the Contacts/provisioning source it reads and it degrades to an empty state when that source is unavailable

#### Scenario: Calendar widget documents Calendar dependency
- **WHEN** `CnCalendarWidget` is used with internal calendars and external ICS URLs
- **THEN** its docs name the NC Calendar dependency and it shows an empty agenda when no events or no calendar backend are present

#### Scenario: nc-widget bridge stays app-agnostic
- **WHEN** `CnNcWidgetWidget` mounts a Nextcloud Dashboard widget
- **THEN** it reads the Nextcloud `OCA.Dashboard` global for the native path and the Nextcloud dashboard OCS endpoint for the API path, imports NO LaunchPad service, and degrades to an empty state when neither is available

#### Scenario: nc-widget is offered in the add-widget picker
- **WHEN** `CnAddWidgetModal` lists the addable types
- **THEN** `nc-widget` is among them, with `CnNcDashboardWidgetForm` (widget picker and vertical or horizontal display mode) as its form

### Requirement: Spend-analytics widget is data-source-decoupled

The library SHALL move the `spend-analytics` widget such that its component imports NO sibling app (financeq/procest); its data source MUST be supplied by the consumer via a `dataSource` prop or a `provide`d injection key exposing `fetchSummary` / `fetchVendorCommitments` / `fetchNarrative`, and the `requires.graphql` declaration MUST remain a soft metadata hint that is never promoted to `manifest.dependencies`.

#### Scenario: No library import of sibling apps
- **WHEN** the `CnSpendAnalyticsWidget` source file is inspected
- **THEN** it contains no `import` of a financeq, procest, or launchpad module path and obtains all data through the injected/prop data source

#### Scenario: Renders with an injected data source
- **WHEN** a consuming app provides a `dataSource` (or injection) exposing the three fetch functions
- **THEN** `CnSpendAnalyticsWidget` renders summary and vendor views from that source

#### Scenario: Degrades when a source is absent
- **WHEN** no spend-analytics data source is provided or a source returns no data
- **THEN** the widget shows its empty-state messages (financeq / procest not installed) instead of throwing, and `requires.graphql` never appears in `manifest.dependencies`

### Requirement: Widget style editor and visibility rules move as isolated modals

The library SHALL move the widget style editor and the widget visibility-rules surface to `CnWidgetStyleEditorModal` and `CnWidgetVisibilityRulesModal`, each in its own file under `src/dialogs/`, reusing the existing `CnWidgetWrapper` for widget header/title/actions chrome rather than introducing a duplicate wrapper component.

#### Scenario: Style editor is an isolated modal
- **WHEN** a consumer opens the widget style editor
- **THEN** `CnWidgetStyleEditorModal` renders as its own `src/dialogs/` file and emits its style result without inlined-modal markup in a parent

#### Scenario: Visibility rules modal is isolated
- **WHEN** a consumer opens the visibility-rules surface
- **THEN** `CnWidgetVisibilityRulesModal` renders include/exclude rules (group, time-of-day, date-range, user-attribute) as its own `src/dialogs/` file

#### Scenario: Chrome reuses CnWidgetWrapper
- **WHEN** a catalog widget renders with header and actions in a consuming context
- **THEN** it uses the library's existing `CnWidgetWrapper` for that chrome and no duplicate wrapper component is added

### Requirement: LaunchPad behaviour is preserved as a consumer

The change SHALL preserve LaunchPad's observable behaviour by having LaunchPad import the registry, `CnAddWidgetModal`, the widgets, the composable, and the modals from `@conduction/nextcloud-vue` instead of its local copies, supplying its spend-analytics data source via injection, with no breaking change to any existing library widget key.

#### Scenario: LaunchPad add-widget flow unchanged
- **WHEN** LaunchPad adopts the library exports and a user opens the Add-widget flow, switches type, edits, and saves
- **THEN** the type picker, validation gate, edit-mode pre-fill, and `submit({type, content})` behave identically to the pre-move LaunchPad flow

#### Scenario: Existing placements keep rendering
- **WHEN** LaunchPad renders dashboards holding placements created before the move
- **THEN** every placement renders identically because each widget's `defaultContent` schema is unchanged

#### Scenario: No existing v2 widget key breaks
- **WHEN** an app uses any existing built-in v2 widget key (`object-table`, `form-renderer`, `map-viewer`, `card-grid`, `data`, `metadata`, `related`, `integration`)
- **THEN** that key resolves exactly as before, unaffected by the catalog move

### Requirement: New components meet library hygiene gates

The library SHALL export every new component from the `src/components/index.js` and `src/index.js` barrels, ship a docs page per public export so `check:docs` passes, carry 100% prop/event/slot JSDoc so `check:jsdoc` meets its baseline, isolate every modal under `src/dialogs/`, use only Nextcloud CSS variables with the `cn-` class prefix, and emit all user strings through the library's own `t()`.

#### Scenario: Barrel and docs coverage
- **WHEN** `npm run check:docs` runs after the move
- **THEN** every new `Cn*` widget, modal, sub-editor, and the registry exports resolve to a documented public export and the check passes

#### Scenario: JSDoc baseline at 100%
- **WHEN** `npm run check:jsdoc` runs against the new components
- **THEN** each new `Cn*` component scores 100% prop/event/slot coverage with no regression below baseline

#### Scenario: Theming and i18n conventions
- **WHEN** a new widget renders
- **THEN** it references only Nextcloud CSS variables (no `--nldesign-*`), uses `cn-`-prefixed classes, and renders strings via the library `t()` with English source strings as keys

### Requirement: A widget header link can carry lead text
CnWidgetWrapper MUST draw `headerLink.lead`, when it is a non-blank text, as plain text right before a header link in
the header's actions group, and MUST draw nothing extra without it.

#### Scenario: Team strip with its lead
- GIVEN a widget with headerLink `{ label: "weekstart om 09:30 in kamer 3.08", href, lead: "Ruud Hofstede is teamleider · " }`
- WHEN its header renders
- THEN "Ruud Hofstede is teamleider ·" is drawn as text right before the link

#### Scenario: No lead
- GIVEN a widget with a header link and no lead
- THEN the header shows only the link, as before

### Requirement: The links widget badge size is configurable

The text-card badge of CnLinksWidget SHALL take its padding, corner radius and line height from the CSS variables
`--cn-links-widget-badge-padding`, `--cn-links-widget-badge-radius` and `--cn-links-widget-badge-line-height`, and
SHALL render as before when they are unset.

#### Scenario: Board pill

- **GIVEN** a text-card links widget whose host sets padding `0 8px`, radius `9px` and line height `18px`
- **WHEN** a link with a badge renders
- **THEN** the badge is 18px tall with a 9px radius

#### Scenario: Default unchanged

- **GIVEN** no badge variables set
- **WHEN** a link with a badge renders
- **THEN** the badge has `2px 8px` padding and a 10px radius

### Requirement: The links widget can draw plain text cards

CnLinksWidget with `content.linkLayout` `text-card` SHALL draw each link as a card without icon, with its label, its
description under the label when set, a pill with `link.badge` when set, and a chevron. Any other layout SHALL render as
before.

#### Scenario: Text card with badge

- **GIVEN** a links widget with `linkLayout` `text-card` and a link "UBO-opgave 2.3" with description "geldt vanaf 1
  december" and badge "nieuw"
- **WHEN** it renders
- **THEN** the card shows no icon, the label over the description, a "nieuw" pill and a chevron

#### Scenario: Default unchanged

- **GIVEN** a links widget without `linkLayout`
- **WHEN** it renders
- **THEN** the links render as `card`, without chevron

### Requirement: The links widget can draw tiles

CnLinksWidget with `content.linkLayout` `tile` SHALL draw each link as a card with its icon centred over its label. Any
other layout SHALL render as before.

#### Scenario: Tile with icon over label

- **GIVEN** a links widget with `linkLayout` `tile` and a link "Nieuwe zaak" with an icon
- **WHEN** it renders
- **THEN** the link is a tile card that shows the icon and, under it, the label "Nieuwe zaak"

#### Scenario: Default unchanged

- **GIVEN** a links widget without `linkLayout`
- **WHEN** it renders
- **THEN** the links render as `card`

### Requirement: A single-row card can give the free space to its actions
CnWidgetWrapper MUST, in a `singleRow` card, set the title group's flex-grow from `--cn-widget-single-row-title-grow`
with a default of `1`, so that a value of `0` puts the body right after the title group and leaves the free space to
the actions at the end.

#### Scenario: Team strip with the initials after the presence line
- GIVEN a single-row widget whose placement sets `--cn-widget-single-row-title-grow: 0`
- WHEN it renders
- THEN the title group does not grow, the body follows it and the header link sits at the far end

#### Scenario: Default
- GIVEN a single-row widget that does not set the hook
- THEN the title group grows as before

### Requirement: A widget card can lay out as one row
CnWidgetWrapper MUST, when `singleRow` is true, lay out the header's left group, the body and the header's actions as
items of one row (actions at the end), and MUST keep the stacked header-over-body layout when it is false or unset.

#### Scenario: Team strip in one row
- GIVEN a widget with title "Team registratie Utrecht", a header link and `singleRow: true`
- WHEN it renders
- THEN the card carries the single-row modifier and the title, the body and the link sit in one row, the link last

#### Scenario: Default
- GIVEN a widget without `singleRow`
- THEN the card carries no single-row modifier and its header sits above its body, as before
