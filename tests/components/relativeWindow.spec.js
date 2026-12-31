/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 */

import { relativeWindow } from '../../src/components/CnChartWidget/relativeWindow.js'

describe('relativeWindow', () => {
	it('covers the next six months from the current month, on any day of it', () => {
		const expected = { from: '2026-12-01T00:00:00.000Z', to: '2027-05-31T23:59:59.999Z' }
		expect(relativeWindow({ unit: 'month', count: 6 }, new Date('2026-12-01T00:00:00Z'))).toEqual(expected)
		expect(relativeWindow({ unit: 'month', count: 6 }, new Date('2026-12-27T21:00:00Z'))).toEqual(expected)
		expect(relativeWindow({ unit: 'month', count: 6 }, new Date('2026-12-31T23:59:59Z'))).toEqual(expected)
	})

	it('moves to the next window when the month changes', () => {
		expect(relativeWindow({ unit: 'month', count: 6 }, new Date('2027-01-01T00:00:00Z')))
			.toEqual({ from: '2027-01-01T00:00:00.000Z', to: '2027-06-30T23:59:59.999Z' })
	})

	it('defaults to months and honours a positive and a negative offset', () => {
		const now = new Date('2026-12-27T00:00:00Z')
		expect(relativeWindow({ count: 1, offset: 1 }, now))
			.toEqual({ from: '2027-01-01T00:00:00.000Z', to: '2027-01-31T23:59:59.999Z' })
		expect(relativeWindow({ count: 2, offset: -2 }, now))
			.toEqual({ from: '2026-10-01T00:00:00.000Z', to: '2026-11-30T23:59:59.999Z' })
	})

	it('handles days, weeks starting on Monday, quarters and years', () => {
		const now = new Date('2026-12-27T10:00:00Z') // a Sunday
		expect(relativeWindow({ unit: 'day', count: 3 }, now))
			.toEqual({ from: '2026-12-27T00:00:00.000Z', to: '2026-12-29T23:59:59.999Z' })
		expect(relativeWindow({ unit: 'week', count: 2 }, now))
			.toEqual({ from: '2026-12-21T00:00:00.000Z', to: '2027-01-03T23:59:59.999Z' })
		expect(relativeWindow({ unit: 'quarter', count: 2 }, now))
			.toEqual({ from: '2026-10-01T00:00:00.000Z', to: '2027-03-31T23:59:59.999Z' })
		expect(relativeWindow({ unit: 'year', count: 1 }, now))
			.toEqual({ from: '2026-01-01T00:00:00.000Z', to: '2026-12-31T23:59:59.999Z' })
	})

	it('answers null for a spec it cannot use', () => {
		expect(relativeWindow(null)).toBeNull()
		expect(relativeWindow({ unit: 'fortnight', count: 2 })).toBeNull()
		expect(relativeWindow({ unit: 'month', count: 0 })).toBeNull()
		expect(relativeWindow({ unit: 'month' })).toBeNull()
		expect(relativeWindow({ unit: 'month', count: 2, offset: 1.5 })).toBeNull()
	})
})
