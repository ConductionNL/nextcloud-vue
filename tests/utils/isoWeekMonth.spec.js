/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * @spec openspec/changes/chart-target-fraction-and-iso-week-months/specs/chart-widget/spec.md#requirement-a-bucket-can-read-its-month-from-an-iso-week
 */

import { isoWeekMonth } from '../../src/utils/isoWeekMonth.js'

describe('isoWeekMonth', () => {
	it('puts a week that spans two months in the month of its Thursday', () => {
		// 2026-W09 runs Monday 23 February to Sunday 1 March; its Thursday is 26 February.
		expect(isoWeekMonth('2026-W09')).toBe('2026-02')
		// 2026-W14 runs Monday 30 March to Sunday 5 April; its Thursday is 2 April.
		expect(isoWeekMonth('2026-W14')).toBe('2026-04')
	})

	it('follows the ISO year at the year boundary', () => {
		// 2026-W01 starts Monday 29 December 2025; its Thursday is 1 January 2026.
		expect(isoWeekMonth('2026-W01')).toBe('2026-01')
		// 2020-W53 runs Monday 28 December 2020 to Sunday 3 January 2021; its Thursday is 31 December 2020.
		expect(isoWeekMonth('2020-W53')).toBe('2020-12')
		// 2025-W01 starts Monday 30 December 2024; its Thursday is 2 January 2025.
		expect(isoWeekMonth('2025-W01')).toBe('2025-01')
	})

	it('reads the compact form and refuses what is not an ISO week', () => {
		expect(isoWeekMonth('2026W09')).toBe('2026-02')
		expect(isoWeekMonth('2026-W54')).toBeNull()
		expect(isoWeekMonth('2026-W00')).toBeNull()
		expect(isoWeekMonth('2026-02-26')).toBeNull()
		expect(isoWeekMonth(null)).toBeNull()
	})
})
