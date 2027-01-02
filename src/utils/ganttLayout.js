/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * The layout of a Gantt chart, worked out from the rows alone.
 *
 * Every dated row is one bar on one line of its own: a Gantt reads top to
 * bottom as a list of work, so bars are never packed together the way the
 * date-axis view packs them. Rows grouped by a parent (a project) sit under
 * that group's heading, and a collapsed group is one summary bar from its
 * earliest start to its latest end. A dependency is an arrow from the bar it
 * waits on to the bar that waits.
 *
 * Rows with no usable dates (one end missing, unparsable, or ending before
 * they start) are returned as `unplanned`, never dropped: a planner opening a
 * Gantt is looking for exactly that work.
 *
 * @module utils/ganttLayout
 */

/** The group key of rows that name no parent. */
export const UNGROUPED = '__ungrouped__'

/** One day in milliseconds. */
export const DAY = 24 * 60 * 60 * 1000

/** A datetime that names no offset, such as `2026-01-05T00:00` or `2026-01-05 09:30:15`. */
const OFFSETLESS_DATETIME = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)$/

/**
 * A date field's value as milliseconds, or null when it cannot be one. A
 * datetime without an offset is read as the wall time typed, on the same
 * clock as a bare date, so its day never shifts with the browser's time zone.
 *
 * @param {*} value The stored value.
 * @return {number|null} The instant.
 */
export function instantOf(value) {
	if (value === undefined || value === null || value === '') {
		return null
	}
	const wall = typeof value === 'string' ? OFFSETLESS_DATETIME.exec(value.trim()) : null
	const parsed = new Date(wall ? wall[1] + 'T' + wall[2] + 'Z' : value).getTime()
	return Number.isNaN(parsed) ? null : parsed
}

/**
 * The ids a dependency field holds: one id, a list of ids, or reference
 * objects carrying an `id` / `uuid` / `value`.
 *
 * @param {*} raw The stored value.
 * @return {Array<string>} The ids.
 */
export function dependencyIdsOf(raw) {
	if (raw === undefined || raw === null || raw === '') {
		return []
	}
	const list = Array.isArray(raw) ? raw : [raw]
	return list
		.map((entry) => {
			if (entry && typeof entry === 'object') {
				return entry.id ?? entry.uuid ?? entry.value ?? ''
			}
			return entry
		})
		.map((id) => String(id ?? '').trim())
		.filter((id) => id !== '')
}

/**
 * A row's key: its own field, else its `@self.id`.
 *
 * @param {object} row The row.
 * @param {string} rowKey The key field.
 * @return {string} The key.
 */
export function rowKeyOf(row, rowKey = 'id') {
	return String(row?.[rowKey] ?? row?.['@self']?.id ?? '')
}

/**
 * Build the chart.
 *
 * @param {object} options The options.
 * @param {Array<object>} [options.rows] The records.
 * @param {string} [options.startField] Where a record's start is.
 * @param {string} [options.endField] Where a record's end is.
 * @param {string} [options.dependsOnField] The ids of the records it waits on.
 * @param {string} [options.groupField] The parent a record belongs to.
 * @param {string} [options.rowKey] The key field.
 * @param {Array<string>} [options.collapsed] The group keys shown as one summary bar.
 * @param {string} [options.ungroupedLabel] The heading of records without a parent.
 * @return {{groups: Array<object>, lines: Array<object>, arrows: Array<object>, unplanned: Array<object>, window: {from: number|null, to: number|null}}} The layout.
 */
export function buildGanttLayout({
	rows = [],
	startField = '',
	endField = '',
	dependsOnField = '',
	groupField = '',
	rowKey = 'id',
	collapsed = [],
	ungroupedLabel = 'Ungrouped',
} = {}) {
	const bars = []
	const unplanned = []
	for (const row of rows) {
		const start = instantOf(row?.[startField])
		const end = instantOf(row?.[endField])
		if (start === null || end === null || end < start) {
			unplanned.push(row)
			continue
		}
		bars.push({ key: rowKeyOf(row, rowKey), row, start, end })
	}
	bars.sort((left, right) => left.start - right.start || left.end - right.end)

	const byGroup = new Map()
	for (const bar of bars) {
		const raw = groupField === '' ? '' : bar.row?.[groupField]
		const value = raw && typeof raw === 'object' ? (raw.id ?? raw.uuid ?? raw.title ?? raw.name ?? '') : raw
		const empty = value === undefined || value === null || String(value).trim() === ''
		const key = groupField === '' ? '' : (empty ? UNGROUPED : String(value))
		const label = raw && typeof raw === 'object' ? String(raw.title ?? raw.name ?? key) : key
		if (byGroup.has(key) === false) {
			byGroup.set(key, { key, label: key === UNGROUPED ? ungroupedLabel : label, bars: [] })
		}
		byGroup.get(key).bars.push(bar)
	}

	const closed = new Set(collapsed.map(String))
	const groups = [...byGroup.values()]
		.sort((left, right) => {
			if (left.key === UNGROUPED) {
				return 1
			}
			if (right.key === UNGROUPED) {
				return -1
			}
			return left.label.localeCompare(right.label)
		})
		.map((group) => ({
			key: group.key,
			label: group.label,
			collapsed: group.key !== '' && closed.has(group.key),
			bars: group.bars,
			summary: {
				start: Math.min(...group.bars.map((bar) => bar.start)),
				end: Math.max(...group.bars.map((bar) => bar.end)),
			},
		}))

	// The lines the chart draws, top to bottom: a heading per named group,
	// then either its bars or, collapsed, nothing more (the heading carries
	// the summary bar). The line index is what the arrows are drawn between.
	const lines = []
	const lineOfBar = new Map()
	for (const group of groups) {
		if (group.key !== '') {
			lines.push({ type: 'group', group })
		}
		if (group.collapsed) {
			for (const bar of group.bars) {
				lineOfBar.set(bar.key, lines.length - 1)
			}
			continue
		}
		for (const bar of group.bars) {
			lineOfBar.set(bar.key, lines.length)
			lines.push({ type: 'bar', bar, group })
		}
	}

	const byKey = new Map(bars.map((bar) => [bar.key, bar]))
	const arrows = []
	if (dependsOnField !== '') {
		for (const bar of bars) {
			for (const id of dependencyIdsOf(bar.row?.[dependsOnField])) {
				const from = byKey.get(id)
				if (from === undefined || from.key === bar.key) {
					continue
				}
				const fromLine = lineOfBar.get(from.key)
				const toLine = lineOfBar.get(bar.key)
				// Both ends inside one collapsed group is one summary bar
				// waiting on itself: there is nothing to point at.
				if (fromLine === toLine && lines[fromLine]?.type === 'group') {
					continue
				}
				arrows.push({
					from: from.key,
					to: bar.key,
					fromLine,
					toLine,
					fromInstant: from.end,
					toInstant: bar.start,
					// A record that starts before the one it waits on ends.
					late: bar.start < from.end,
				})
			}
		}
	}

	const instants = bars.flatMap((bar) => [bar.start, bar.end])
	return {
		groups,
		lines,
		arrows,
		unplanned,
		window: instants.length === 0
			? { from: null, to: null }
			: { from: Math.min(...instants), to: Math.max(...instants) },
	}
}

/**
 * The window widened to whole units of the zoom level, so the scale starts
 * and ends on a tick.
 *
 * @param {{from: number|null, to: number|null}} window The data window.
 * @param {'day'|'week'|'month'} zoom The zoom level.
 * @return {{from: number|null, to: number|null}} The padded window.
 */
export function paddedWindow(window, zoom = 'week') {
	if (window.from === null || window.to === null) {
		return window
	}
	const from = startOfUnit(window.from, zoom)
	let to = startOfUnit(window.to, zoom)
	to = nextUnit(to, zoom)
	return { from, to }
}

/**
 * The ticks of the scale between two instants.
 *
 * @param {{from: number|null, to: number|null}} window The padded window.
 * @param {'day'|'week'|'month'} zoom The zoom level.
 * @return {Array<number>} The tick instants, the first one included.
 */
export function ticksOf(window, zoom = 'week') {
	if (window.from === null || window.to === null) {
		return []
	}
	const ticks = []
	for (let at = window.from; at < window.to && ticks.length < 1000; at = nextUnit(at, zoom)) {
		ticks.push(at)
	}
	return ticks
}

/**
 * The start of the day, ISO week (Monday) or month an instant falls in, UTC.
 *
 * @param {number} instant Milliseconds.
 * @param {'day'|'week'|'month'} zoom The unit.
 * @return {number} The start.
 */
export function startOfUnit(instant, zoom) {
	const date = new Date(instant)
	const day = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
	if (zoom === 'month') {
		return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1)
	}
	if (zoom === 'week') {
		const weekday = (new Date(day).getUTCDay() + 6) % 7
		return day - weekday * DAY
	}
	return day
}

/**
 * The start of the next unit.
 *
 * @param {number} instant The start of a unit.
 * @param {'day'|'week'|'month'} zoom The unit.
 * @return {number} The next start.
 */
export function nextUnit(instant, zoom) {
	if (zoom === 'month') {
		const date = new Date(instant)
		return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)
	}
	return instant + (zoom === 'week' ? 7 : 1) * DAY
}

/**
 * A moved date written back in the shape it was read in: a bare date stays a
 * bare date (`2026-03-04`), a datetime without an offset keeps its precision,
 * fractional seconds included, and gets none (`2026-03-04T09:00`), anything
 * else becomes an ISO timestamp.
 *
 * @param {*} original The stored value before the move.
 * @param {number} instant The new instant.
 * @return {string} The value to save.
 */
export function storedDateOf(original, instant) {
	const iso = new Date(instant).toISOString()
	if (typeof original === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(original)) {
		return iso.slice(0, 10)
	}
	const wall = typeof original === 'string' ? OFFSETLESS_DATETIME.exec(original.trim()) : null
	if (wall) {
		const seconds = wall[2].length === 5 ? 16 : 19
		const separator = original.trim().charAt(10)
		const fraction = /\.(\d+)$/.exec(wall[2])
		return iso.slice(0, 10) + separator + iso.slice(11, seconds) + (fraction ? '.' + (iso.slice(20, 23) + fraction[1].slice(3)).slice(0, fraction[1].length) : '')
	}
	return iso
}
