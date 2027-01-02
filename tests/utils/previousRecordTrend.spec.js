/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/pill-and-basis-point-formatters/specs/cell-pill-and-basis-point-formats/spec.md#requirement-a-detail-field-can-show-its-trend-against-the-previous-record
 */
import { previousRecordOf, trendQueryParams } from '../../src/utils/previousRecordTrend.js'

const TREND = { groupBy: 'vendor', orderBy: 'period' }

describe('trendQueryParams', () => {
	it('asks for the current record\'s series, newest first', () => {
		expect(trendQueryParams(TREND, { vendor: 'v1', period: '2026-12' })).toEqual({ vendor: 'v1', _order: { period: 'desc' }, _limit: 100 })
	})

	it('asks for nothing without a group value or a complete config', () => {
		expect(trendQueryParams(TREND, { period: '2026-12' })).toBeNull()
		expect(trendQueryParams({ groupBy: 'vendor' }, { vendor: 'v1' })).toBeNull()
		expect(trendQueryParams(null, { vendor: 'v1' })).toBeNull()
	})
})

describe('previousRecordOf', () => {
	const records = [
		{ id: '1', vendor: 'v1', period: '2026-10-01', score: 70 },
		{ id: '2', vendor: 'v1', period: '2026-11-01', score: 80 },
		{ id: '3', vendor: 'v1', period: '2026-12-01', score: 90 },
		{ id: '4', vendor: 'v2', period: '2026-11-15', score: 10 },
	]

	it('picks the record right before the current one in the same group', () => {
		expect(previousRecordOf(records, records[2], TREND).id).toBe('2')
	})

	it('ignores other groups and the record itself', () => {
		expect(previousRecordOf(records, records[1], TREND).id).toBe('1')
	})

	it('returns null for the first record of a group', () => {
		expect(previousRecordOf(records, records[0], TREND)).toBeNull()
	})

	it('orders numbers as well as dates', () => {
		const rows = [{ id: 'a', vendor: 'v', period: 1 }, { id: 'b', vendor: 'v', period: 2 }]
		expect(previousRecordOf(rows, rows[1], TREND).id).toBe('a')
	})

	it('returns null when the order value is not readable', () => {
		expect(previousRecordOf(records, { id: '9', vendor: 'v1', period: 'soon' }, TREND)).toBeNull()
	})
})
