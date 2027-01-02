/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Date buckets: rows land under Overdue, This week or Later by their date.
 *
 * @spec openspec/changes/computed-fields-and-buckets/specs/computed-fields/spec.md#requirement-an-index-can-group-rows-into-buckets
 */
import { bucketKeyOf, groupByDateBuckets, NO_DATE_KEY } from '../../src/utils/dateBuckets.js'

const NOW = new Date(2026, 11, 30, 15, 30)
const BUCKETS = [
	{ key: 'overdue', label: 'Overdue', before: 0 },
	{ key: 'week', label: 'This week', before: 7 },
	{ key: 'later', label: 'Later' },
]

describe('bucketKeyOf', () => {
	it('puts yesterday in overdue and today in this week', () => {
		expect(bucketKeyOf(new Date(2026, 11, 29, 23, 59), BUCKETS, NOW)).toBe('overdue')
		expect(bucketKeyOf(new Date(2026, 11, 30, 0, 0), BUCKETS, NOW)).toBe('week')
	})

	it('ends this week before the same day next week', () => {
		expect(bucketKeyOf(new Date(2027, 0, 5, 23, 0), BUCKETS, NOW)).toBe('week')
		expect(bucketKeyOf(new Date(2027, 0, 6, 0, 0), BUCKETS, NOW)).toBe('later')
	})

	it('reads ISO strings and timestamps', () => {
		expect(bucketKeyOf('2026-12-01T10:00:00', BUCKETS, NOW)).toBe('overdue')
		expect(bucketKeyOf(new Date(2027, 5, 1).getTime(), BUCKETS, NOW)).toBe('later')
	})

	it('reads a plain date as local midnight, also west of UTC', () => {
		const saved = process.env.TZ
		process.env.TZ = 'America/New_York'
		try {
			const now = new Date(2026, 11, 30, 15, 30)
			expect(bucketKeyOf('2026-12-30', BUCKETS, now)).toBe('week')
			expect(bucketKeyOf('2026-12-29', BUCKETS, now)).toBe('overdue')
			expect(bucketKeyOf('2027-01-06', BUCKETS, now)).toBe('later')
		} finally {
			process.env.TZ = saved
		}
	})

	it('says none for an empty or invalid date', () => {
		expect(bucketKeyOf('', BUCKETS, NOW)).toBe(NO_DATE_KEY)
		expect(bucketKeyOf(null, BUCKETS, NOW)).toBe(NO_DATE_KEY)
		expect(bucketKeyOf('not a date', BUCKETS, NOW)).toBe(NO_DATE_KEY)
	})

	it('says nothing fits when every bucket ends before the date', () => {
		expect(bucketKeyOf(new Date(2030, 0, 1), BUCKETS.slice(0, 2), NOW)).toBe('')
	})
})

describe('groupByDateBuckets', () => {
	const rows = [
		{ id: 1, due: '2027-03-01' },
		{ id: 2, due: '2026-12-01' },
		{ id: 3, due: null },
		{ id: 4, due: '2026-12-31' },
		{ id: 5, due: '2026-11-15' },
	]

	it('sections follow the bucket order and keep the row order inside', () => {
		const sections = groupByDateBuckets(rows, 'due', BUCKETS, NOW, 'No date')
		expect(sections.map((s) => [s.key, s.label, s.rows.map((r) => r.id)])).toEqual([
			['overdue', 'Overdue', [2, 5]],
			['week', 'This week', [4]],
			['later', 'Later', [1]],
			['none', 'No date', [3]],
		])
	})

	it('leaves out empty buckets', () => {
		const sections = groupByDateBuckets([{ id: 1, due: '2027-03-01' }], 'due', BUCKETS, NOW)
		expect(sections.map((s) => s.key)).toEqual(['later'])
	})

	it('puts a row no bucket takes with the rows without a date', () => {
		const sections = groupByDateBuckets([{ id: 1, due: '2030-01-01' }], 'due', BUCKETS.slice(0, 2), NOW)
		expect(sections.map((s) => [s.key, s.rows.length])).toEqual([['none', 1]])
	})

	it('copes with missing rows and buckets', () => {
		expect(groupByDateBuckets(undefined, 'due', undefined, NOW)).toEqual([])
	})
})
