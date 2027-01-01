/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

import { dayKey, parseDateValue } from './dateVariant.js'

/**
 * Hourly rows for a week grid, one per hour from `dayStart` up to (not
 * including) `dayEnd`.
 *
 * @param {number} [dayStart] First hour shown (0 to 23).
 * @param {number} [dayEnd] Hour the grid stops at (1 to 24).
 * @return {Array<{key: string, label: string, start: string, end: string}>} The rows.
 * @spec openspec/changes/calendar-endpoint-range/specs/index-page/spec.md#requirement-the-calendar-can-show-a-week-as-a-time-grid
 */
export function weekHourRows(dayStart = 8, dayEnd = 18) {
	const first = Math.min(Math.max(Math.trunc(dayStart) || 0, 0), 23)
	const last = Math.min(Math.max(Math.trunc(dayEnd) || 24, first + 1), 24)
	const rows = []
	for (let hour = first; hour < last; hour++) {
		const start = `${String(hour).padStart(2, '0')}:00`
		const end = `${String(hour + 1).padStart(2, '0')}:00`
		rows.push({ key: String(hour), label: start, start, end })
	}
	return rows
}

/**
 * The Monday of the week a date falls in.
 *
 * @param {Date} date Any day of the week.
 * @return {Date} That week's Monday at local midnight.
 */
export function mondayOf(date) {
	const back = (date.getDay() + 6) % 7
	return new Date(date.getFullYear(), date.getMonth(), date.getDate() - back)
}

/**
 * The window a week grid shows, as `YYYY-MM-DD` days.
 *
 * @param {Date} monday The Monday of the week.
 * @param {number} [days] How many days the grid has (5 or 7).
 * @return {{rangeStart: string, rangeEnd: string}} First and last visible day.
 * @spec openspec/changes/calendar-endpoint-range/specs/index-page/spec.md#requirement-the-calendar-can-show-a-week-as-a-time-grid
 */
export function weekRange(monday, days = 5) {
	const end = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + Math.max(days, 1) - 1)
	return { rangeStart: dayKey(monday), rangeEnd: dayKey(end) }
}

/**
 * Read a nested value by dotted path.
 *
 * @param {object} object The row.
 * @param {string} path A field or `a.b` path.
 * @return {unknown} The value, or undefined.
 */
function readField(object, path) {
	return String(path).split('.').reduce((value, part) => (value === null || value === undefined ? undefined : value[part]), object)
}

/**
 * Rows to week-grid entries. A row lands on the day of its date field and in
 * the hour row of its time; a row with no time of day, or an hour outside the
 * grid, is not drawn. A row whose `availabilityField` is truthy is an
 * availability block and carries an "Available" pill.
 *
 * @param {object[]} objects The rows.
 * @param {object} calendar The `config.calendar` block.
 * @param {string} [rowKey] The row identity field.
 * @param {string} [availableLabel] The (translated) availability pill text.
 * @return {Array<object>} Entries for `CnWeekGrid` `items`.
 * @spec openspec/changes/calendar-endpoint-range/specs/index-page/spec.md#requirement-the-calendar-can-show-a-week-as-a-time-grid
 */
export function weekItems(objects, calendar, rowKey = 'id', availableLabel = 'Available') {
	const items = []
	for (const object of objects || []) {
		const raw = readField(object, calendar.dateField)
		const when = parseDateValue(raw)
		// A date-only value has no hour to place the entry in.
		if (!when || (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw))) {
			continue
		}
		const titleSource = readField(object, calendar.titleField || 'title') ?? readField(object, 'name') ?? object[rowKey]
		const item = {
			key: String(object[rowKey] ?? `${dayKey(when)}-${when.getHours()}`),
			date: dayKey(when),
			row: String(when.getHours()),
			title: String(titleSource ?? ''),
			source: object,
		}
		if (calendar.availabilityField && readField(object, calendar.availabilityField)) {
			item.pill = { label: availableLabel, variant: 'info' }
		}
		items.push(item)
	}
	return items
}
