/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Like-for-like period windows for a stat tile's comparison with the
 * previous period: the current period so far, and the same stretch of the
 * period before it (the 1st to the 15th of this month against the 1st to the
 * 15th of last month).
 */

const UNITS = ['day', 'week', 'month', 'quarter', 'year']

/**
 * The start of the calendar `unit` that holds `date` (local time; a week
 * starts on Monday).
 *
 * @param {Date} date The moment.
 * @param {string} unit day, week, month, quarter or year.
 * @return {Date} The start of that unit.
 */
function startOf(date, unit) {
	const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
	if (unit === 'week') {
		d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
	} else if (unit === 'month') {
		d.setDate(1)
	} else if (unit === 'quarter') {
		d.setMonth(d.getMonth() - (d.getMonth() % 3), 1)
	} else if (unit === 'year') {
		d.setMonth(0, 1)
	}
	return d
}

/**
 * The start of the unit before the one that starts at `start`.
 *
 * @param {Date} start The start of the current unit.
 * @param {string} unit day, week, month, quarter or year.
 * @return {Date} The start of the previous unit.
 */
function previousStart(start, unit) {
	const d = new Date(start)
	if (unit === 'day') {
		d.setDate(d.getDate() - 1)
	} else if (unit === 'week') {
		d.setDate(d.getDate() - 7)
	} else if (unit === 'month') {
		d.setMonth(d.getMonth() - 1)
	} else if (unit === 'quarter') {
		d.setMonth(d.getMonth() - 3)
	} else {
		d.setFullYear(d.getFullYear() - 1)
	}
	return d
}

/**
 * The current and the previous window for `unit`, as ISO strings, or null
 * for an unknown unit. The previous window is as long as the current one has
 * run, capped at the end of the previous unit, so a short month never counts
 * days the current one has not reached.
 *
 * @param {string} unit day, week, month, quarter or year.
 * @param {Date} [now] The moment to measure from (default: now).
 * @return {{current: {from: string, to: string}, previous: {from: string, to: string}}|null}
 */
export function previousPeriodWindows(unit, now = new Date()) {
	if (!UNITS.includes(unit)) {
		return null
	}
	const curStart = startOf(now, unit)
	const prevStart = previousStart(curStart, unit)
	const elapsed = now.getTime() - curStart.getTime()
	const prevEnd = new Date(Math.min(prevStart.getTime() + elapsed, curStart.getTime()))
	return {
		current: { from: curStart.toISOString(), to: now.toISOString() },
		previous: { from: prevStart.toISOString(), to: prevEnd.toISOString() },
	}
}

/**
 * `filter` with `field` limited to the window (`gte` from, `lt` to). An
 * operator map already on that field is kept and the window added to it.
 *
 * @param {object} filter The source filter.
 * @param {string} field The date field.
 * @param {{from: string, to: string}} window The window.
 * @return {object} A new filter.
 */
export function filterInWindow(filter, field, window) {
	const base = filter && typeof filter === 'object' ? filter : {}
	const own = base[field] && typeof base[field] === 'object' && !Array.isArray(base[field]) ? base[field] : {}
	return { ...base, [field]: { ...own, gte: window.from, lt: window.to } }
}
