/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * dashboardWidgetRegistry — the shared, mutable single source of truth for the
 * dashboard widget catalog (cn-widget-library, design D1).
 *
 * This registry is intentionally SEPARATE from `BUILT_IN_WIDGETS` (the v2
 * manifest widget set in `builtInWidgets.js`). The two systems compose at the
 * `CnWidgetGrid` resolution boundary — `BUILT_IN_WIDGETS` → this registry →
 * consumer `cnRegistry` inject (override wins last) — but their cores stay
 * independent: `BUILT_IN_WIDGETS` keys are object-detail widgets that need a
 * loaded OpenRegister object, whereas catalog widgets are content/config-driven.
 *
 * Each entry maps a widget `type` string (the value persisted in a placement)
 * to a `{renderer, form, defaultContent, displayName, icon, requires?}`
 * descriptor. The catalog widgets self-register into this registry at import
 * time via `registerDashboardWidget()` (each widget capability owns its own
 * registration; this module ships EMPTY and gains entries as widgets land —
 * Wave 0 has none yet). The `CnAddWidgetModal` consults `listWidgetTypes()` /
 * `getWidgetTypeEntry()` to render the type picker and the per-type sub-form.
 *
 * Registration policy (design D2): last-registration-wins. Registering an
 * existing `type` overwrites the prior entry and emits a development
 * `console.warn` naming the overwritten type so accidental double-registration
 * is visible. Consumer `cnRegistry` overrides still win over this registry at
 * `CnWidgetGrid` resolution time, so an app never has to mutate this shared
 * object to skin a single widget.
 *
 * @spec openspec/specs/cn-widget-library/spec.md
 */

import { isValidWidgetPlaceholder } from '../../utils/resolveWidgetPlaceholder.js'

/**
 * @typedef {object} DashboardWidgetEntry
 * @property {object} renderer Vue component reference for the dashboard grid (may be a lazy/async component definition).
 * @property {object|null} form Vue component reference for the `CnAddWidgetModal` sub-form, or `null`/`undefined` for a renderer-only type (excluded from the picker).
 * @property {object} defaultContent Initial `content` payload seeded into new placements.
 * @property {string} displayName Human-readable type name shown in the type picker.
 * @property {string} icon Material Design icon name used in the type picker.
 * @property {boolean} [noChrome] The type draws no widget chrome (title, background, icon), so `CnAddWidgetModal` hides its Appearance block for it (a divider).
 * @property {number} [minHeight] The fewest grid rows a placement of this type may take, below the grid's own minimum (a divider: 1). A host copies it onto the layout item as `minHeight`.
 * @property {number} [minWidth] The fewest grid columns a placement of this type may take, below the grid's own minimum (an app tile: 1). A host copies it onto the layout item as `minWidth`.
 * @property {string[]} [surfaces] Surfaces this type may be added on (e.g. `['app-dashboard']`, `['detail-page']`). Omitted means the default dashboard surfaces. A detail-only widget (like `data`) sets `['detail-page']` so it never appears in the dashboard Add-widget picker.
 * @property {boolean} [public] Whether a PUBLIC host (an anonymous visitor at a public origin, such as the portal) may mount this widget. Default `false`, and `registerDashboardWidget()` records it: a widget author opts in deliberately. A non-boolean value is refused.
 * @property {string|{shape: string, count?: number}} [placeholder] The shape the widget waits in while its content loads: `rows`, `lines`, `block`, `tiles`, `counter` or `heading`, or `{ shape, count }` with `count` 1 to 24 (widget-placeholder-shape, design D1/D2). Covers every widget of the type unless a manifest widget declares its own. `registerDashboardWidget()` refuses an invalid value.
 * @property {string[]} [translatable] The content paths that hold a text a reader sees (`title`, `cta.label`, `links[].label`): each holds a plain string or a language map `{ nl, en }`. `customTitle` is translatable on every type with chrome without being listed.
 * @property {string} [kind] The gallery kind `CnWidgetPicker` files the type under (shared-widget-gallery REQ-SWG-013). Default `content`.
 * @property {string} [description] One plain line that says what the widget does, shown on its gallery card.
 * @property {string[]} [synonyms] Extra search words for the gallery, such as `['tekst']` for a text widget.
 * @property {{gridWidth: number, gridHeight: number}} [defaultSize] The size a new placement takes, each a whole number from 1 to 12. Default 4 by 3. `registerDashboardWidget()` refuses an invalid value.
 * @property {object} [sampleContent] The content a gallery miniature renders the type with (`preview: true`, no request).
 * @property {{graphql?: string[]}} [requires] Soft runtime-source hint for cross-app widgets — names the sibling-app schemas the widget reads. NEVER a `manifest.dependencies` entry.
 */

/**
 * The shared dashboard widget registry. A mutable object map keyed by widget
 * `type` string. Catalog widgets self-register into it; consumer apps may
 * extend or override it via {@link registerDashboardWidget}.
 *
 * @type {Record<string, DashboardWidgetEntry>}
 */
export const dashboardWidgetRegistry = {}

/**
 * Register (or override) a widget type in the shared registry.
 *
 * Last-registration-wins (design D2): registering an existing `type`
 * overwrites the prior entry. When an override occurs and `NODE_ENV` is not
 * `'production'`, a `console.warn` naming the overwritten type is emitted so
 * accidental double-registration surfaces in development.
 *
 * @param {string} type the widget type key (the persisted placement type).
 * @param {DashboardWidgetEntry} entry the descriptor to register.
 * @return {void}
 */
export function registerDashboardWidget(type, entry) {
	if (typeof type !== 'string' || type === '') {
		return
	}
	// Default closed: an anonymous visitor may only ever see a widget whose
	// author said so. Refuse, rather than coerce, a value that is not a boolean:
	// "yes" must not quietly become true, or false.
	if (entry && entry.public !== undefined && typeof entry.public !== 'boolean') {
		throw new TypeError(`[dashboardWidgetRegistry] widget type "${type}": \`public\` must be a boolean, got ${typeof entry.public}.`)
	}
	// The placeholder shape is a closed enum (widget-placeholder-shape D1):
	// refuse a typo at registration, where it is cheap to find, instead of
	// letting the widget wait in the wrong shape on every dashboard.
	if (entry && entry.placeholder !== undefined && !isValidWidgetPlaceholder(entry.placeholder)) {
		throw new TypeError(`[dashboardWidgetRegistry] widget type "${type}": \`placeholder\` must be one of rows, lines, block, tiles, counter, heading, or { shape, count } with count 1 to 24.`)
	}
	// The gallery size is a pair of whole cells (shared-widget-gallery REQ-SWG-013).
	if (entry && entry.defaultSize !== undefined && !isValidDefaultSize(entry.defaultSize)) {
		throw new TypeError(`[dashboardWidgetRegistry] widget type "${type}": \`defaultSize\` must be { gridWidth, gridHeight }, each a whole number from 1 to 12.`)
	}
	if (entry && entry.public === undefined) {
		if (Object.isExtensible(entry)) {
			entry.public = false
		} else {
			entry = { ...entry, public: false }
		}
	}
	const isOverride = Object.hasOwn(dashboardWidgetRegistry, type)
	// Read through `globalThis` rather than a bare `process`: this module is
	// bundled for the browser, where `process` is simply absent, and the
	// optional chain states that as plainly as the old `typeof` guard did.
	const env = globalThis.process?.env
	if (isOverride && env && env.NODE_ENV !== 'production') {
		// eslint-disable-next-line no-console
		console.warn(`[dashboardWidgetRegistry] widget type "${type}" is already registered — overriding the previous entry (last-registration-wins).`)
	}
	dashboardWidgetRegistry[type] = entry
}

/**
 * List every registered widget type that has a usable form component. The
 * `CnAddWidgetModal` type picker calls this; renderer-only types (entries with
 * a null/undefined `form`) are excluded so the user is never offered a type
 * they cannot configure.
 *
 * @param {string} [surface] Optional surface key to filter by (default
 *   `'app-dashboard'`). Entries whose `surfaces` excludes it are dropped, so a
 *   detail-only type (e.g. `data`) never appears in the dashboard picker. Pass
 *   the matching surface to list detail-page types.
 * @return {string[]} the registered type keys whose entry has a non-null form.
 */
export function listWidgetTypes(surface = 'app-dashboard') {
	return Object.keys(dashboardWidgetRegistry).filter((type) => dashboardWidgetRegistry[type]
		&& dashboardWidgetRegistry[type].form !== null
		&& dashboardWidgetRegistry[type].form !== undefined
		&& widgetTypeAllowsSurface(dashboardWidgetRegistry[type], surface))
}

/**
 * List the widget types a USER may add to their own dashboard.
 *
 * 🔴 IT IS AN OPT-IN, AND THAT IS THE WHOLE POINT. `listWidgetTypes()` answers
 * what an administrator may put on a page for everybody, which is a much
 * larger set: an admin configures a widget once, with the register and schema
 * in front of them, and a user picking from the same list would be offered
 * types that need configuration they cannot supply and cannot be told about.
 * So a type is offerable to a user only when its registry entry says
 * `userAddable: true`.
 *
 * @param {string} [surface] The surface key, as {@link listWidgetTypes} uses it.
 * @return {string[]} The type keys a user may add themselves.
 */
export function listUserAddableWidgetTypes(surface = 'app-dashboard') {
	return listWidgetTypes(surface).filter((type) => dashboardWidgetRegistry[type]?.userAddable === true)
}

/**
 * The presets a manifest offers a user, from `config.userWidgets[]`.
 *
 * A preset is a widget an app has already configured, offered under a name a
 * user recognises: "one of my saved views", "my tasks". It exists because the
 * registry types a user may add are deliberately few, and the two lists a user
 * actually wants are both `object-list` widgets that need a query the app
 * knows and the user does not.
 *
 * An entry with no `id` or no `kind` is dropped rather than offered: a preset
 * nobody can identify cannot be added, and one with no kind has nothing to
 * render.
 *
 * @param {object|null} config The page config.
 * @return {Array<{ id: string, kind: string, label: string, widget: object }>} The offerable presets.
 */
export function userWidgetPresets(config) {
	const declared = config?.userWidgets
	if (!Array.isArray(declared)) {
		return []
	}

	const presets = []
	for (const entry of declared) {
		const id = String(entry?.id ?? '').trim()
		const kind = String(entry?.kind ?? '').trim()
		if (id === '' || kind === '') {
			continue
		}

		presets.push({
			id,
			kind,
			label: String(entry?.label ?? id),
			// The widget definition the app configured, copied so a caller
			// adding one twice does not hand the grid the same object twice.
			widget: { ...(entry?.widget || {}) },
		})
	}

	return presets
}

/**
 * Whether a widget type may be mounted by a public host. False for an unknown
 * type: the decision and the lookup are one thing.
 *
 * @param {string} type the widget type key.
 * @return {boolean} true only for a registered entry with `public: true`.
 */
export function isPublicWidgetType(type) {
	const entry = dashboardWidgetRegistry[type]
	return Boolean(entry) && entry.public === true
}

/**
 * Look up a widget type entry; returns `null` when the type is unknown so the
 * caller can fall back gracefully.
 *
 * @param {string} type the widget type key.
 * @return {DashboardWidgetEntry|null} the registry entry or `null`.
 */
export function getWidgetTypeEntry(type) {
	return dashboardWidgetRegistry[type] || null
}

/**
 * Whether a registry entry is offerable on a given surface. An entry with no
 * `surfaces` is offerable everywhere; otherwise the surface must be listed.
 *
 * @param {DashboardWidgetEntry} entry the registry entry.
 * @param {string} surface the surface key (e.g. `'app-dashboard'`, `'detail-page'`).
 * @return {boolean} true when the entry may be added on that surface.
 */
export function widgetTypeAllowsSurface(entry, surface) {
	if (!entry) {
		return false
	}
	if (!Array.isArray(entry.surfaces) || entry.surfaces.length === 0) {
		return true
	}
	return entry.surfaces.includes(surface)
}

/**
 * Return a fresh copy of the `defaultContent` blob for a registered type, or
 * `{}` for unknown types so the caller never has to null-check. A shallow copy
 * is returned so a caller mutating the result does not pollute the registry
 * defaults or another caller's content.
 *
 * @param {string} type the widget type key.
 * @return {object} a fresh copy of the type's `defaultContent`.
 */
export function getDefaultContent(type) {
	const entry = dashboardWidgetRegistry[type]
	if (!entry) {
		return {}
	}
	return { ...entry.defaultContent }
}

/** The size a new placement takes when its type declares none, in cells. */
export const DEFAULT_WIDGET_SIZE = Object.freeze({ w: 4, h: 3 })

/**
 * Whether a `defaultSize` is `{ gridWidth, gridHeight }`, each a whole number from 1 to 12.
 *
 * @param {*} size The value to check.
 * @return {boolean}
 */
function isValidDefaultSize(size) {
	const cell = (value) => Number.isInteger(value) && value >= 1 && value <= 12
	return size !== null && typeof size === 'object' && cell(size.gridWidth) && cell(size.gridHeight)
}

/**
 * The size, in cells, a new placement of a registered type takes.
 *
 * @param {string} type The widget type key.
 * @return {{w: number, h: number}} The type's `defaultSize`, or 4 by 3.
 */
export function widgetDefaultSize(type) {
	const size = dashboardWidgetRegistry[type] && dashboardWidgetRegistry[type].defaultSize
	return size ? { w: size.gridWidth, h: size.gridHeight } : { ...DEFAULT_WIDGET_SIZE }
}
