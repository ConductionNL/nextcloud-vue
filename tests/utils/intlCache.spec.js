/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/archive/2026-12-05-intl-formatters-reused/tasks.md#task-1
 */
import { formatBoardDate } from '../../src/utils/boardDate.js'
import { clearIntlCache, dateTimeFormat, listFormat, relativeTimeFormat } from '../../src/utils/intlCache.js'

beforeEach(() => clearIntlCache())

describe('intlCache', () => {
	it('hands out one formatter per locale and options', () => {
		const a = dateTimeFormat('nl-NL', { day: 'numeric', month: 'long' })
		expect(dateTimeFormat('nl-NL', { day: 'numeric', month: 'long' })).toBe(a)
		expect(dateTimeFormat('nl-NL', { day: 'numeric', month: 'short' })).not.toBe(a)
		expect(dateTimeFormat('en-GB', { day: 'numeric', month: 'long' })).not.toBe(a)
		expect(dateTimeFormat(undefined, { day: 'numeric' })).toBe(dateTimeFormat(undefined, { day: 'numeric' }))
	})

	it('formats as a new formatter does', () => {
		const date = new Date(2026, 11, 4)
		const options = { day: 'numeric', month: 'long', year: 'numeric' }
		expect(dateTimeFormat('nl-NL', options).format(date)).toBe(new Intl.DateTimeFormat('nl-NL', options).format(date))
		expect(listFormat('nl-NL', { type: 'conjunction' }).format(['a', 'b'])).toBe(new Intl.ListFormat('nl-NL', { type: 'conjunction' }).format(['a', 'b']))
		expect(relativeTimeFormat('en', { numeric: 'auto' }).format(-1, 'day')).toBe('yesterday')
	})

	it('throws for an unknown locale as the constructor does, and keeps nothing', () => {
		expect(() => dateTimeFormat('not a locale!', {})).toThrow(RangeError)
		expect(() => dateTimeFormat('not a locale!', {})).toThrow(RangeError)
	})

	it('builds a board date cell formatter once for many cells', () => {
		const spy = jest.spyOn(Intl, 'DateTimeFormat')
		const now = new Date(2026, 11, 4)
		for (let day = 1; day <= 20; day++) {
			formatBoardDate(new Date(2026, 10, day), now, 'nl-NL')
		}
		expect(spy).toHaveBeenCalledTimes(1)
		spy.mockRestore()
	})
})
