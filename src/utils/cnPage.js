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
 * - `cnPage`: the shared format itself
 */

export const CN_PAGE_VERSION = 1
export const CN_PAGE_COLUMNS = 12
export const CN_PAGE_FORMATS = Object.freeze(['cnPage', 'launchpad', 'manifest-v2'])

const GEOMETRY = ['gridX', 'gridY', 'gridWidth', 'gridHeight']

/** Per format: the key holding the widget type and the key holding its settings. */
const KEYS = {
	cnPage: { type: 'type', content: 'content' },
	launchpad: { type: 'widgetId', content: 'content' },
	'manifest-v2': { type: 'widgetKey', content: 'props' },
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
 * @return {Array<object>} The stored widgets.
 */
export function fromCnPage(page, format = 'cnPage') {
	keysOf(format)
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
