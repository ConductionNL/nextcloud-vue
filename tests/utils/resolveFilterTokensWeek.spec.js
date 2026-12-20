/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `@weekStart` / `@nextWeekStart`: "this week" as an ISO week, local time.
 *
 * @spec openspec/changes/stat-limit-remaining/specs/filter-tokens/spec.md#requirement-a-filter-can-say-this-week
 */
import { resolveFilterTokens, resolveFilterValue } from '../../src/utils/resolveFilterTokens.js'
import { SENTINEL_TOKEN_PATTERNS } from '../../src/utils/sentinelTokens.js'

describe('resolveFilterTokens: the ISO week', () => {
	afterEach(() => jest.useRealTimers())

	const at = (y, m, d, h = 12) => {
		jest.useFakeTimers()
		jest.setSystemTime(new Date(y, m - 1, d, h, 0, 0))
	}

	it('a Sunday belongs to the week that began the Monday before', () => {
		at(2026, 12, 20)
		expect(resolveFilterValue('@weekStart')).toBe('2026-12-14')
		expect(resolveFilterValue('@nextWeekStart')).toBe('2026-12-21')
	})

	it('a Monday starts its own week, also just after midnight', () => {
		at(2026, 12, 21, 0)
		expect(resolveFilterValue('@weekStart')).toBe('2026-12-21')
		expect(resolveFilterValue('@nextWeekStart')).toBe('2026-12-28')
	})

	it('crosses a month and a year', () => {
		at(2027, 1, 1)
		expect(resolveFilterValue('@weekStart')).toBe('2026-12-28')
		expect(resolveFilterValue('@nextWeekStart')).toBe('2027-01-04')
	})

	it('resolves inside an operator map', () => {
		at(2026, 12, 17)
		expect(resolveFilterTokens({ date: { gte: '@weekStart', lt: '@nextWeekStart' } }))
			.toEqual({ date: { gte: '2026-12-14', lt: '2026-12-21' } })
	})

	it('is a filter-context sentinel', () => {
		const re = new RegExp(SENTINEL_TOKEN_PATTERNS.filter)
		expect(re.test('@weekStart')).toBe(true)
		expect(re.test('@nextWeekStart')).toBe(true)
		expect(re.test('@weekEnd')).toBe(false)
	})
})
