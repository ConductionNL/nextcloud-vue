/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/archive/2026-12-05-list-counts-in-one-request/specs/index-page/spec.md#requirement-list-counts-go-out-as-one-request
 */

import { countBatchFilter } from '../../src/utils/fetchAggregate.js'

describe('countBatchFilter', () => {
	it('passes a plain count filter through', () => {
		expect(countBatchFilter({}, { status: 'active', read: false, priority: 2 })).toEqual({ status: 'active', read: false, priority: 2 })
		expect(countBatchFilter({ metric: 'count' }, {})).toEqual({})
	})

	it('leaves out empty and null plain values, as the aggregation request does', () => {
		expect(countBatchFilter({}, { status: '', owner: null, team: undefined, kind: 'x' })).toEqual({ kind: 'x' })
	})

	it('keeps operator maps and operator keys', () => {
		expect(countBatchFilter({}, { deadline: { gte: '2026-01-01' }, 'createdAt[lt]': '2026-02-01' }))
			.toEqual({ deadline: { gte: '2026-01-01' }, 'createdAt[lt]': '2026-02-01' })
		expect(countBatchFilter({}, { deadline: {} })).toEqual({})
	})

	it('sends anything else to the aggregation endpoint', () => {
		expect(countBatchFilter({ metric: 'sum' }, {})).toBeNull()
		expect(countBatchFilter({ field: 'amount' }, {})).toBeNull()
		expect(countBatchFilter({}, { '@self.owner': 'admin' })).toBeNull()
		expect(countBatchFilter({}, { status: ['a', 'b'] })).toBeNull()
		expect(countBatchFilter({}, { deadline: { gte: null } })).toBeNull()
		expect(countBatchFilter({}, { deadline: { in: ['a'] } })).toBeNull()
	})
})
