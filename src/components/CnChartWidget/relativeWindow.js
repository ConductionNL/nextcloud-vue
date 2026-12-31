/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 */

const UNITS = ['day', 'week', 'month', 'quarter', 'year']

/**
 * The first instant (UTC) of the calendar period that holds `date`.
 *
 * @param {Date} date The reference date.
 * @param {string} unit One of day, week (Monday first), month, quarter, year.
 * @return {Date} Start of that period.
 */
function periodStart(date, unit) {
	const y = date.getUTCFullYear()
	const m = date.getUTCMonth()
	const d = date.getUTCDate()
	switch (unit) {
		case 'week':
			return new Date(Date.UTC(y, m, d - ((date.getUTCDay() + 6) % 7)))
		case 'month':
			return new Date(Date.UTC(y, m, 1))
		case 'quarter':
			return new Date(Date.UTC(y, m - (m % 3), 1))
		case 'year':
			return new Date(Date.UTC(y, 0, 1))
		default:
			return new Date(Date.UTC(y, m, d))
	}
}

/**
 * Move a period start by a whole number of periods.
 *
 * @param {Date} start A period start.
 * @param {string} unit The period unit.
 * @param {number} count Periods to move (may be negative).
 * @return {Date} The moved start.
 */
function shiftPeriods(start, unit, count) {
	const y = start.getUTCFullYear()
	const m = start.getUTCMonth()
	const d = start.getUTCDate()
	switch (unit) {
		case 'week':
			return new Date(Date.UTC(y, m, d + (7 * count)))
		case 'month':
			return new Date(Date.UTC(y, m + count, 1))
		case 'quarter':
			return new Date(Date.UTC(y, m + (3 * count), 1))
		case 'year':
			return new Date(Date.UTC(y + count, 0, 1))
		default:
			return new Date(Date.UTC(y, m, d + count))
	}
}

/**
 * The window of a relative range, counted from the period that holds `now`.
 *
 * `{ unit: 'month', count: 6 }` is the current month and the five after it;
 * `offset` moves the first period (`1` starts next month, `-2` two months back).
 * The window ends on the last millisecond of its last period, so it is the same
 * whichever day the dashboard opens within a period.
 *
 * @param {{unit?: string, offset?: number, count?: number}} spec The relative range.
 * @param {Date} [now] The reference instant.
 * @return {{from: string, to: string}|null} ISO bounds, or null when the spec is not usable.
 */
export function relativeWindow(spec, now = new Date()) {
	if (!spec || typeof spec !== 'object') {
		return null
	}
	const unit = String(spec.unit || 'month').toLowerCase()
	const count = Number(spec.count)
	const offset = Number(spec.offset ?? 0)
	if (!UNITS.includes(unit) || !Number.isInteger(count) || count < 1 || !Number.isInteger(offset)) {
		return null
	}
	const first = shiftPeriods(periodStart(now, unit), unit, offset)
	const after = shiftPeriods(first, unit, count)
	return {
		from: first.toISOString(),
		to: new Date(after.getTime() - 1).toISOString(),
	}
}
