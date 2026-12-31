/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The week view's rows, window and entries.
 *
 * @spec openspec/changes/calendar-endpoint-range/specs/index-page/spec.md#requirement-the-calendar-can-show-a-week-as-a-time-grid
 */

import { mondayOf, weekHourRows, weekItems, weekRange } from '../../src/utils/weekCalendar.js'

describe('weekHourRows', () => {
	it('draws one row per hour from 08:00 to 18:00 by default', () => {
		const rows = weekHourRows()
		expect(rows).toHaveLength(10)
		expect(rows[0]).toEqual({ key: '8', label: '08:00', start: '08:00', end: '09:00' })
		expect(rows[9].key).toBe('17')
	})

	it('keeps the range inside the day and never empty', () => {
		expect(weekHourRows(-3, 99)).toHaveLength(24)
		expect(weekHourRows(20, 5)).toHaveLength(1)
	})
})

describe('weekRange', () => {
	it('spans Monday to Friday, or the whole week', () => {
		const monday = new Date(2026, 9, 5)
		expect(weekRange(monday)).toEqual({ rangeStart: '2026-10-05', rangeEnd: '2026-10-09' })
		expect(weekRange(monday, 7)).toEqual({ rangeStart: '2026-10-05', rangeEnd: '2026-10-11' })
	})
})

describe('mondayOf', () => {
	it('returns the Monday of a Sunday and of a Wednesday', () => {
		expect(mondayOf(new Date(2026, 9, 11)).getDate()).toBe(5)
		expect(mondayOf(new Date(2026, 9, 7)).getDate()).toBe(5)
	})
})

describe('weekItems', () => {
	const calendar = { dateField: 'start', titleField: 'name', availabilityField: 'free' }

	it('places a row on its day and hour', () => {
		const items = weekItems([{ id: 'a', name: 'Intake', start: '2026-10-05T09:30:00' }], calendar)
		expect(items).toHaveLength(1)
		expect(items[0]).toMatchObject({ key: 'a', date: '2026-10-05', row: '9', title: 'Intake' })
		expect(items[0].pill).toBeUndefined()
	})

	it('marks an availability block with the pill', () => {
		const items = weekItems([{ id: 'b', name: 'Slot', start: '2026-10-06T14:00:00', free: true }], calendar, 'id', 'Vrij')
		expect(items[0].pill).toEqual({ label: 'Vrij', variant: 'info' })
	})

	it('skips a row with no date, a bad date or only a day', () => {
		const items = weekItems([
			{ id: 'c', name: 'No date' },
			{ id: 'd', name: 'Bad', start: 'soon' },
			{ id: 'e', name: 'Day only', start: '2026-10-07' },
		], calendar)
		expect(items).toEqual([])
	})
})
