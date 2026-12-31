/**
 * SPDX-FileCopyrightText: 2024 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 */

'use strict'

/**
 * Dialect-B def keys that are `widgetEntry` fields in the v2 schema, so they
 * stay on the entry instead of being folded into `props`.
 *
 * @type {Set<string>}
 */
const ENTRY_LEVEL_KEYS = new Set(['roles', 'visibleWhen', 'requiredApp', 'code', 'headerWrap', 'headerLink', 'showButtons', 'track', 'clear', 'sameHeight', 'sizeToContent', 'eager', 'tabGroup', 'dateChip', '_note', 'ncDashboard'])

/** The v2 schema's `widgetEntry.id` pattern. */
const ENTRY_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * convergeTypedWidgets — dialect-B → canonical widget convergence.
 *
 * Dialect-B expresses a page's widgets as typed defs `{ id, type, ... }`
 * plus a SEPARATE placement array `config.layout[]` (`{ widgetId, gridX, gridY,
 * gridWidth, gridHeight }`). It appears in two carriers:
 *
 *   - `config.widgets[]` + `config.layout[]`  (detail-page carrier — the shape
 *     zaakafhandelapp / petstore detail pages use today), and
 *   - top-level `widgets:[{ id, type }]` + `config.layout[]` (the shape used in
 *     the convergence spec scenario).
 *
 * The canonical dialect is a single top-level `widgets[]` array of
 * `{ widgetKey, slot, gridX, gridY, gridWidth, gridHeight, props?, dataSource? }`
 * entries with placement inline on the entry and NO parallel `config.layout[]`.
 * (`gridWidth`/`gridHeight` are the actual v2 schema key names; the convergence
 * change's shorthand `gridW`/`gridH` maps onto them.)
 *
 * This transform:
 *   - maps each typed def's `type` → `widgetKey`,
 *   - folds the matching `config.layout[]` entry's grid coordinates onto it,
 *   - defaults `slot` to `"body"` (preserving any explicit slot),
 *   - collects the remaining fields into `props` (keeping `dataSource` and any
 *     `@resolve:` fields at entry level),
 *   - removes the now-empty `config.layout` (and `config.widgets`).
 *
 * Entries that are ALREADY canonical (carry `widgetKey`) are preserved verbatim
 * and their order relative to converted entries is kept (canonical entries that
 * were already top-level come first, then converted defs).
 *
 * Idempotence: a page with no `config.widgets`, no `config.layout`, and no
 * dialect-B top-level entries is returned unchanged (same object reference), so
 * re-running on canonical input is a byte-identical no-op.
 *
 * @param {object} page A v2 page definition (any type)
 * @return {{ page: object, count: number }} Transformed page + count converted
 */
function convergeTypedWidgets(page) {
	if (!page || typeof page !== 'object') {
		return { page, count: 0 }
	}

	const cfg = (page.config && typeof page.config === 'object' && !Array.isArray(page.config))
		? page.config
		: null

	const allConfigWidgets = cfg && Array.isArray(cfg.widgets) ? cfg.widgets : []
	const configLayout = cfg && Array.isArray(cfg.layout) ? cfg.layout : []
	const topWidgets = Array.isArray(page.widgets) ? page.widgets : []

	// A widget that a dashboard's `config.kpiRow` or a detail page's
	// `config.sideColumn` names by id, and that no layout cell places, is drawn
	// by that row or column from its definition. It keeps that definition in
	// `config.widgets` and gets no body cell, so it shows once.
	const kpiRowIds = cfg && Array.isArray(cfg.kpiRow) ? cfg.kpiRow : []
	const sideColumnIds = cfg && Array.isArray(cfg.sideColumn) ? cfg.sideColumn.filter((entry) => typeof entry === 'string') : []
	const hostedIds = new Set([...kpiRowIds, ...sideColumnIds])
	const placedIds = new Set(configLayout.map((item) => (item && typeof item === 'object' ? (item.widgetId ?? item.i ?? item.id) : undefined)))
	const isHostedOnly = (def) => def && typeof def === 'object' && hostedIds.has(def.id) && !placedIds.has(def.id)
	const hostedDefs = allConfigWidgets.filter(isHostedOnly)
	const configWidgets = allConfigWidgets.filter((def) => !isHostedOnly(def))

	// A top-level entry is dialect-B when it has a `type` but no `widgetKey`.
	const isDialectB = (w) => w && typeof w === 'object'
		&& typeof w.type === 'string'
		&& (w.widgetKey === undefined || w.widgetKey === null)
	const dialectBTop = topWidgets.filter(isDialectB)

	// Nothing to converge → byte-identical no-op (idempotence guarantee).
	if (configWidgets.length === 0 && configLayout.length === 0 && dialectBTop.length === 0) {
		return { page, count: 0 }
	}

	// Build widgetId → layout entry map. Layout entries reference their widget
	// via `widgetId` (real apps), `i` (grid-layout convention) or `id`.
	const layoutById = {}
	for (const item of configLayout) {
		if (!item || typeof item !== 'object') {
			continue
		}
		const key = item.widgetId ?? item.i ?? item.id
		if (key !== undefined && key !== null) {
			layoutById[key] = item
		}
	}

	const canonicalTop = topWidgets.filter((w) => !isDialectB(w))
	const typedDefs = [...configWidgets, ...dialectBTop]

	// A typed `custom` widget gets its component from the page's `slots` map
	// (`widget-<id>` → registry name). A canonical entry has no slot to fill, so
	// the registry name becomes its widgetKey and the consumed slot is dropped.
	const pageSlots = (page.slots && typeof page.slots === 'object' && !Array.isArray(page.slots))
		? { ...page.slots }
		: null
	const slotComponent = (def) => {
		if (!pageSlots || !def || def.type !== 'custom' || def.widgetKey || def.id === undefined) {
			return null
		}
		const name = pageSlots['widget-' + def.id]
		if (typeof name !== 'string' || name === '') {
			return null
		}
		delete pageSlots['widget-' + def.id]
		return name
	}

	const hostedBy = findTabHosts(typedDefs)

	let autoRow = 0
	const converted = typedDefs.map((def) => {
		const component = slotComponent(def)
		const source = component ? { ...def, widgetKey: component } : def
		return convertDef(source, layoutById, hostedBy, () => {
			const row = autoRow
			return row
		}, (h) => {
			autoRow += h
		})
	})

	const mergedWidgets = [...canonicalTop, ...converted]

	// Strip config.widgets and config.layout from config; the definitions the
	// KPI row and the side column draw stay in config.widgets.
	let updatedConfig = cfg
	if (cfg) {
		const { widgets: _w, layout: _l, ...restConfig } = cfg
		updatedConfig = hostedDefs.length > 0 ? { ...restConfig, widgets: hostedDefs } : restConfig
	}

	const updatedPage = { ...page, widgets: mergedWidgets }
	if (pageSlots) {
		if (Object.keys(pageSlots).length > 0) {
			updatedPage.slots = pageSlots
		} else {
			delete updatedPage.slots
		}
	}
	if (cfg) {
		updatedPage.config = updatedConfig
	}

	return { page: updatedPage, count: converted.length }
}

/**
 * Map each widget id that a `tabs` def lists (`widgetId` or `widgetIds`, in its
 * `content.tabs` as the old detail dialect writes it, or in `props`, `props.content`
 * or on the def itself) to the id of that tabs def.
 *
 * @param {object[]} defs Typed widget defs
 * @return {object} widgetId → tabs widget id
 */
function findTabHosts(defs) {
	const hosted = {}
	for (const def of defs) {
		if (!def || typeof def !== 'object' || (def.widgetKey || def.type) !== 'tabs' || def.id === undefined) {
			continue
		}
		const tabs = [def.content, def.props, def.props && def.props.content, def]
			.map((holder) => (holder && typeof holder === 'object' && Array.isArray(holder.tabs) ? holder.tabs : null))
			.find((list) => list !== null) || []
		for (const tab of tabs) {
			const ids = [tab && tab.widgetId, ...((tab && Array.isArray(tab.widgetIds)) ? tab.widgetIds : [])]
			for (const hostedId of ids) {
				if (typeof hostedId === 'string' && hostedId !== def.id) {
					hosted[hostedId] = def.id
				}
			}
		}
	}
	return hosted
}

/**
 * Convert a single dialect-B typed def to a canonical widget entry.
 *
 * @param {object} def Typed widget def `{ id, type, ... }`
 * @param {object} layoutById widgetId → layout entry map
 * @param {object} hostedBy widgetId → id of the tabs widget that hosts it (only widgets without a layout cell)
 * @param {Function} nextRow Returns the current auto-placement row
 * @param {Function} advanceRow Advances the auto-placement row by a height
 * @return {object} Canonical widget entry
 */
function convertDef(def, layoutById, hostedBy, nextRow, advanceRow) {
	const layout = (def && def.id !== undefined && layoutById[def.id]) || {}

	const grid = readGrid(layout)
	const gridX = grid.gridX ?? 0
	const gridY = grid.gridY ?? nextRow()
	const gridWidth = grid.gridWidth ?? 2
	const gridHeight = grid.gridHeight ?? 2

	const {
		id,
		type,
		widgetKey,
		slot,
		title,
		dataSource,
		props: ownProps,
		integrationId,
		gridX: _gx,
		gridY: _gy,
		gridWidth: _gw,
		gridHeight: _gh,
		...rest
	} = def

	const resolveEntries = Object.entries(rest).filter(([k]) => k.startsWith('@resolve:'))
	const entryLevel = Object.entries(rest).filter(([k]) => ENTRY_LEVEL_KEYS.has(k))
	const propEntries = Object.entries(rest).filter(([k]) => !k.startsWith('@resolve:') && !ENTRY_LEVEL_KEYS.has(k))

	const entry = {}
	// Keep the identity when it is a valid entry id: user layouts and `delta`
	// merges key widgets by it, so dropping it orphans both.
	if (typeof id === 'string' && ENTRY_ID_PATTERN.test(id)) {
		entry.id = id
	}
	// A `custom` def has no widget type of its own: the app draws it, and
	// the typed form found it by id (the `#widget-<id>` slot). `custom` is no
	// registry key, so the converted entry is looked up by that id instead,
	// where the app registers its component; otherwise the grid names the id
	// in its "Widget unavailable" cell rather than the useless word `custom`.
	const customKey = (type === 'custom' && typeof id === 'string' && ENTRY_ID_PATTERN.test(id)) ? id : undefined
	Object.assign(entry, {
		widgetKey: widgetKey || customKey || type || id,
		slot: slot || 'body',
		gridX,
		gridY,
		gridWidth,
		gridHeight,
	})
	// Placement keys (visibleWhen, roles, _note, …) are widgetEntry fields;
	// inside `props` they would be forwarded to the component and ignored.
	for (const [k, v] of entryLevel) {
		entry[k] = v
	}
	// The layout entry's own placement flags (sizeToContent, sameHeight, …)
	// survive too; a key the def itself sets wins.
	for (const k of ENTRY_LEVEL_KEYS) {
		if (layout[k] !== undefined && entry[k] === undefined) {
			entry[k] = layout[k]
		}
	}

	// A widget a tabs widget hosts had no cell in the old layout: mark it so the
	// grid skips it and the tabs widget still resolves it.
	if (def && def.id !== undefined && !layoutById[def.id] && hostedBy[def.id] !== undefined) {
		entry.hostedBy = hostedBy[def.id]
	}

	const props = {}
	if (title) {
		props.title = title
	}
	for (const [k, v] of propEntries) {
		props[k] = v
	}
	// A dialect-B `integrationId` names the leaf; CnIntegrationWidget reads it as `only`.
	if (integrationId !== undefined && (entry.widgetKey === 'integration')) {
		props.only = integrationId
	} else if (integrationId !== undefined) {
		props.integrationId = integrationId
	}
	// The def's own `props` are already component props: merge, never nest.
	if (ownProps && typeof ownProps === 'object' && !Array.isArray(ownProps)) {
		Object.assign(props, ownProps)
	} else if (ownProps !== undefined) {
		props.props = ownProps
	}
	// showTitle from the layout entry is a per-widget presentation flag.
	if (typeof layout.showTitle === 'boolean') {
		props.showTitle = layout.showTitle
	}
	if (Object.keys(props).length > 0) {
		entry.props = props
	}
	if (dataSource !== undefined) {
		entry.dataSource = dataSource
	}
	for (const [k, v] of resolveEntries) {
		entry[k] = v
	}

	// Advance the auto-placement cursor only when the layout gave no explicit y.
	if (grid.gridY === undefined) {
		advanceRow(gridHeight)
	}

	return entry
}

/**
 * Read grid coordinates from a layout entry, accepting both the canonical
 * `gridX/gridY/gridWidth/gridHeight` keys and the terse `x/y/w/h` variant.
 *
 * @param {object} layout Layout entry
 * @return {{gridX?:number, gridY?:number, gridWidth?:number, gridHeight?:number}}
 */
function readGrid(layout) {
	const num = (v) => (typeof v === 'number' ? v : undefined)
	return {
		gridX: num(layout.gridX) ?? num(layout.x),
		gridY: num(layout.gridY) ?? num(layout.y),
		gridWidth: num(layout.gridWidth) ?? num(layout.w),
		gridHeight: num(layout.gridHeight) ?? num(layout.h),
	}
}

module.exports = { convergeTypedWidgets }
