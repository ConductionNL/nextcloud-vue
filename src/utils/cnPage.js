/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * cnPage v1: the one page JSON every Conduction widget builder (launchpad,
 * buildiq, portaliq) stores, exports and moves (hydra change
 * shared-page-editor-kit, design D3):
 *
 *   { version: 1, columns, widgets: [{ id, type, gridX, gridY, gridWidth, gridHeight, content, chrome? }] }
 *
 * A reader maps an app's stored format into it, a writer maps it back. Every
 * key a reader does not name stays on the widget untouched, so
 * `fromCnPage(toCnPage(x, f), f)` deep-equals `x`.
 *
 * Formats:
 * - `launchpad`: placements `{ id, widgetId, gridX, gridY, gridWidth, gridHeight, content, ... }`
 * - `manifest-v2`: widget entries `{ id, widgetKey, gridX, gridY, gridWidth, gridHeight, props, slot? }`
 *   (portaliq site pages, buildiq app pages)
 * - `manifest-dashboard`: a manifest `type: dashboard` page config `{ widgets, layout }` (buildiq's v1
 *   dashboards, `CnDashboardPage` props): widget definitions `{ id, title, type, content?, props?, dataSource? }`
 *   and layout items `{ id, widgetId, gridX, gridY, gridWidth, gridHeight, showTitle? }` joined by
 *   `widgetId`. Each layout item becomes one cnPage widget carrying its definition; a definition no item
 *   places is kept on the page and written back after the placed ones. `fromCnPage` returns
 *   `{ widgets, layout }` for this format.
 * - `cnPage`: the shared format itself
 */

export const CN_PAGE_VERSION = 1
export const CN_PAGE_COLUMNS = 12
export const CN_PAGE_FORMATS = Object.freeze(['cnPage', 'launchpad', 'manifest-v2', 'manifest-dashboard'])

const GEOMETRY = ['gridX', 'gridY', 'gridWidth', 'gridHeight']

/** Per format: the key holding the widget type and the key holding its settings. */
const KEYS = {
	cnPage: { type: 'type', content: 'content' },
	launchpad: { type: 'widgetId', content: 'content' },
	'manifest-v2': { type: 'widgetKey', content: 'props' },
	'manifest-dashboard': { type: 'type', content: 'content' },
}

const DASHBOARD = 'manifest-dashboard'

/**
 * Read a manifest dashboard config into cnPage widgets: one per layout item,
 * carrying its definition. The definition's id is remembered when the item
 * names another one, so the write back keeps both.
 *
 * @param {{widgets?: Array<object>, layout?: Array<object>}} stored The config.
 * @return {{widgets: Array<object>, unplaced: Array<object>}} The widgets, and the definitions no item places.
 */
function dashboardToCnWidgets(stored) {
	const defs = Array.isArray(stored?.widgets) ? copy(stored.widgets) : []
	const layout = Array.isArray(stored?.layout) ? copy(stored.layout) : []
	const placed = new Set()
	const widgets = layout.map((item, index) => {
		const source = item || {}
		const def = defs.find((candidate) => candidate && candidate.id === source.widgetId) || null
		if (def) {
			placed.add(def.id)
		}
		const { widgetId, ...rest } = source
		const out = { ...(def ? copy(def) : {}), ...rest }
		out.id = source.id !== undefined ? source.id : `widget-${index + 1}`
		out.type = typeof def?.type === 'string' ? def.type : ''
		const hasContent = def && def.content !== undefined
		out.content = hasContent && def.content && typeof def.content === 'object' ? def.content : {}
		const defKeys = def ? Object.keys(def).filter((key) => !['id', 'type', 'content'].includes(key)) : []
		// Keys the definition and the layout item both carry: the item's value is on the widget, the definition's kept here.
		const shared = defKeys.filter((key) => Object.hasOwn(rest, key))
		out._from = {
			format: DASHBOARD,
			widgetId,
			defKeys,
			...(shared.length > 0 ? { defValues: Object.fromEntries(shared.map((key) => [key, def[key]])) } : {}),
			...(hasContent ? {} : { noContent: true }),
			...(source.id === undefined ? { noId: true } : {}),
			...(def ? {} : { noDef: true }),
		}
		return out
	})
	return { widgets, unplaced: defs.filter((def) => !def || !placed.has(def.id)) }
}

/**
 * Write cnPage widgets back into a manifest dashboard config.
 *
 * @param {{widgets: Array<object>, _from?: object}} page The page.
 * @return {{widgets: Array<object>, layout: Array<object>}} The config.
 */
function dashboardFromCnPage(page) {
	const defs = []
	const seen = new Set()
	const layout = []
	for (const widget of (Array.isArray(page?.widgets) ? page.widgets : [])) {
		const source = copy(widget) || {}
		const from = source._from && source._from.format === DASHBOARD ? source._from : null
		const defKeys = from ? from.defKeys : []
		const defId = from && from.widgetId !== undefined ? from.widgetId : source.id
		const item = {}
		const def = { id: defId, type: source.type ?? '' }
		for (const [key, value] of Object.entries(source)) {
			if (['_from', 'type', 'content'].includes(key)) {
				continue
			}
			if (defKeys.includes(key)) {
				def[key] = from?.defValues && Object.hasOwn(from.defValues, key) ? from.defValues[key] : value
				if (from?.defValues && Object.hasOwn(from.defValues, key)) {
					item[key] = value
				}
				continue
			}
			item[key] = value
		}
		if (!(from?.noContent && (!source.content || Object.keys(source.content).length === 0))) {
			def.content = source.content ?? {}
		}
		if (from?.noId) {
			delete item.id
		}
		const layoutItem = { ...(item.id !== undefined ? { id: item.id } : {}), widgetId: defId }
		for (const [key, value] of Object.entries(item)) {
			if (key !== 'id') {
				layoutItem[key] = value
			}
		}
		layout.push(layoutItem)
		if (!from?.noDef && !seen.has(defId)) {
			seen.add(defId)
			defs.push(def)
		}
	}
	const unplaced = page?._from && page._from.format === DASHBOARD && Array.isArray(page._from.unplaced) ? copy(page._from.unplaced) : []
	return { widgets: [...defs, ...unplaced.filter((def) => !def || !seen.has(def.id))], layout }
}

/**
 * @param {string} format A format name.
 * @return {{type: string, content: string}} Its keys.
 */
function keysOf(format) {
	const keys = KEYS[format]
	if (!keys) {
		throw new TypeError(`[cnPage] unknown page format "${format}"; one of ${CN_PAGE_FORMATS.join(', ')}.`)
	}
	return keys
}

/**
 * @param {object|Array|undefined} value Plain JSON data.
 * @return {object|Array|undefined} A deep copy of it.
 */
function copy(value) {
	return value === undefined ? undefined : JSON.parse(JSON.stringify(value))
}

/**
 * The type a stored widget names in a format, or '' when it names none.
 * A manifest-v2 entry may carry `type` instead of `widgetKey`.
 *
 * @param {object} widget The stored widget.
 * @param {string} format The format.
 * @return {string} The type.
 */
function storedType(widget, format) {
	const keys = keysOf(format)
	const value = widget?.[keys.type] ?? (format === 'manifest-v2' ? widget?.type : undefined)
	return typeof value === 'string' ? value : ''
}

/**
 * Read one stored widget into a cnPage widget. Keys the shared JSON does not
 * name are kept; the key the type came from is remembered in `_from` so a
 * write back restores the same spelling.
 *
 * @param {object} widget The stored widget.
 * @param {string} format The format it is stored in.
 * @param {number} index Its position, for a fallback id.
 * @return {object} The cnPage widget.
 */
export function toCnWidget(widget, format, index = 0) {
	const keys = keysOf(format)
	const source = copy(widget) || {}
	const out = { ...source }
	const typeKey = format === 'manifest-v2' && source.widgetKey === undefined && source.type !== undefined ? 'type' : keys.type
	delete out[keys.type]
	delete out[keys.content]
	if (typeKey !== keys.type) {
		delete out[typeKey]
	}
	out.id = source.id !== undefined ? source.id : `widget-${index + 1}`
	out.type = storedType(source, format)
	for (const key of GEOMETRY) {
		if (source[key] !== undefined) {
			out[key] = source[key]
		}
	}
	out.content = source[keys.content] && typeof source[keys.content] === 'object' ? source[keys.content] : {}
	const from = {}
	if (typeKey !== keys.type) {
		from.type = typeKey
	}
	if (source.id === undefined) {
		from.noId = true
	}
	if (source[keys.content] === undefined) {
		from.noContent = true
	}
	if (Object.keys(from).length > 0 && format !== 'cnPage') {
		out._from = { format, ...from }
	}
	return out
}

/**
 * Write one cnPage widget back into a stored format.
 *
 * @param {object} widget The cnPage widget.
 * @param {string} format The target format.
 * @return {object} The stored widget.
 */
export function fromCnWidget(widget, format) {
	const keys = keysOf(format)
	const source = copy(widget) || {}
	const from = source._from && source._from.format === format ? source._from : null
	// A widget written into another format leaves its origin behind.
	const out = { ...source }
	delete out._from
	delete out.type
	delete out.content
	if (from?.noId) {
		delete out.id
	}
	const typeKey = from?.type || keys.type
	out[typeKey] = source.type ?? ''
	if (!(from?.noContent && (!source.content || Object.keys(source.content).length === 0))) {
		out[keys.content] = source.content ?? {}
	}
	return out
}

/**
 * Read a stored page into cnPage v1.
 *
 * @param {Array<object>|object} stored An array of widgets, or an object with `widgets` (and optionally `columns`).
 * @param {string} format The format it is stored in.
 * @return {{version: number, columns: number, widgets: Array<object>}} The page.
 */
export function toCnPage(stored, format = 'cnPage') {
	keysOf(format)
	if (format === DASHBOARD) {
		const { widgets, unplaced } = dashboardToCnWidgets(stored)
		const page = { version: CN_PAGE_VERSION, columns: Number(stored?.columns) > 0 ? Number(stored.columns) : CN_PAGE_COLUMNS, widgets }
		if (unplaced.length > 0) {
			page._from = { format: DASHBOARD, unplaced }
		}
		return page
	}
	const widgets = Array.isArray(stored) ? stored : (Array.isArray(stored?.widgets) ? stored.widgets : [])
	const columns = !Array.isArray(stored) && Number(stored?.columns) > 0 ? Number(stored.columns) : CN_PAGE_COLUMNS
	return {
		version: CN_PAGE_VERSION,
		columns,
		widgets: widgets.map((widget, index) => toCnWidget(widget, format, index)),
	}
}

/**
 * Write a cnPage back into a stored format: the widget array.
 *
 * @param {{widgets: Array<object>}} page The page.
 * @param {string} format The target format.
 * @return {Array<object>|{widgets: Array<object>, layout: Array<object>}} The stored widgets; `{ widgets, layout }` for `manifest-dashboard`.
 */
export function fromCnPage(page, format = 'cnPage') {
	keysOf(format)
	if (format === DASHBOARD) {
		return dashboardFromCnPage(page)
	}
	return (Array.isArray(page?.widgets) ? page.widgets : []).map((widget) => fromCnWidget(widget, format))
}

/**
 * What is wrong with a cnPage, as a list of plain sentences; empty when it is
 * sound. A widget without a type or with a geometry outside the columns is a
 * problem; an app's own extra keys are not.
 *
 * @param {object} page The page.
 * @return {string[]} The problems.
 */
export function cnPageProblems(page) {
	const problems = []
	if (!page || page.version !== CN_PAGE_VERSION) {
		problems.push(`version is not ${CN_PAGE_VERSION}`)
	}
	const columns = Number(page?.columns) || CN_PAGE_COLUMNS
	const seen = new Set()
	for (const widget of (Array.isArray(page?.widgets) ? page.widgets : [])) {
		const id = widget?.id
		if (seen.has(id)) {
			problems.push(`widget ${id} appears twice`)
		}
		seen.add(id)
		if (!widget?.type) {
			problems.push(`widget ${id} has no type`)
		}
		const x = Number(widget?.gridX ?? 0)
		const w = Number(widget?.gridWidth ?? 1)
		if (x < 0 || w < 1 || x + w > columns) {
			problems.push(`widget ${id} does not fit in ${columns} columns`)
		}
	}
	return problems
}

/**
 * Migrate stored pages to cnPage v1. A dry run (the default) changes nothing
 * and reports per page what it would write and what it cannot read; a page
 * with a problem is never written, it is reported and left as it is.
 *
 * @param {Array<{id: string, widgets: Array<object>, columns?: number}>} pages The stored pages.
 * @param {string} format Their format.
 * @param {{dryRun?: boolean}} [options] `dryRun: false` returns the pages to write.
 * @return {{dryRun: boolean, pages: Array<{id: string, ok: boolean, problems: string[], widgets: number, page: object|null}>}} The report.
 */
export function migrateCnPages(pages, format, options = {}) {
	const dryRun = options.dryRun !== false
	const report = (Array.isArray(pages) ? pages : []).map((stored, index) => {
		const page = toCnPage(stored, format)
		const problems = cnPageProblems(page)
		return {
			id: String(stored?.id ?? index),
			ok: problems.length === 0,
			problems,
			widgets: page.widgets.length,
			page: dryRun || problems.length > 0 ? null : page,
		}
	})
	return { dryRun, pages: report }
}
