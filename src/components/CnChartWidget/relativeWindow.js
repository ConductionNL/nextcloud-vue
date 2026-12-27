/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 */

const UNITS = ['day', 'week', 'month', 'year']

/**
 * The first day of the calendar unit that holds `now`, read in local time.
 *
 * @param {Date} now The moment to read.
 * @param {string} unit One of day, week (ISO, Monday first), month, year.
 * @return {{y: number, m: number, d: number}}
 */
function startOfUnit(now, unit) {
	const y = now.getFullYear()
	const m = now.getMonth()
	const d = now.getDate()
	if (unit === 'year') {
		return { y, m: 0, d: 1 }
	}
	if (unit === 'month') {
		return { y, m, d: 1 }
	}
	if (unit === 'week') {
		return { y, m, d: d - ((now.getDay() + 6) % 7) }
	}
	return { y, m, d }
}

/**
 * The start of a unit `steps` units after `start`, as a UTC instant on the same
 * calendar fields, so the window lines up with the backend's period labels.
 *
 * @param {{y: number, m: number, d: number}} start The unit's first day.
 * @param {string} unit The unit.
 * @param {number} steps How many units on.
 * @return {number} Epoch milliseconds.
 */
function shifted(start, unit, steps) {
	if (unit === 'year') {
		return Date.UTC(start.y + steps, 0, 1)
	}
	if (unit === 'month') {
		return Date.UTC(start.y, start.m + steps, 1)
	}
	return Date.UTC(start.y, start.m, start.d + (steps * (unit === 'week' ? 7 : 1)))
}

/**
 * The `{from, to}` window of a chart's `bucket.relativeWindow`: `count` whole
 * units starting at the unit that holds today, moved by `offset` units
 * (`-1` starts at the previous unit). `to` is the last millisecond of the
 * window. Answers null for a missing or malformed window, so the caller falls
 * back to the date chip.
 *
 * @param {{unit: string, count: number, offset?: number}|null|undefined} win The window.
 * @param {Date} [now] Today; defaults to the current time.
 * @return {{from: string, to: string}|null}
 */
export function relativeWindowRange(win, now = new Date()) {
	if (!win || typeof win !== 'object' || !UNITS.includes(win.unit)) {
		return null
	}
	const count = Number(win.count)
	const offset = win.offset === undefined ? 0 : Number(win.offset)
	if (!Number.isInteger(count) || count < 1 || !Number.isInteger(offset)) {
		return null
	}
	const start = startOfUnit(now, win.unit)
	return {
		from: new Date(shifted(start, win.unit, offset)).toISOString(),
		to: new Date(shifted(start, win.unit, offset + count) - 1).toISOString(),
	}
}
