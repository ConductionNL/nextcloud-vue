/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-list-column-can-count-related-objects-per-row
 */
import { countColumnsOf, fillRowTokens } from '../../src/utils/rowCountColumns.js'

describe('countColumnsOf', () => {
	it('keeps only columns with a register and schema to count', () => {
		const cols = [
			{ key: 'name' },
			{ key: 'openCases', countFrom: { register: 'r', schema: 'case' } },
			{ key: 'broken', countFrom: { register: 'r' } },
		]
		expect(countColumnsOf(cols).map((c) => c.key)).toEqual(['openCases'])
		expect(countColumnsOf(null)).toEqual([])
	})
})

describe('fillRowTokens', () => {
	it('fills @row tokens, nested and in operator maps, and leaves other values', () => {
		const row = { id: 'o1', '@self': { id: 'u-1' } }
		expect(fillRowTokens({ requester: '@row.id', status: { ne: 'closed' }, owner: '@me' }, row))
			.toEqual({ requester: 'o1', status: { ne: 'closed' }, owner: '@me' })
		expect(fillRowTokens({ ref: '@row.@self.id' }, row)).toEqual({ ref: 'u-1' })
	})

	it('answers null when the row has no value for a token', () => {
		expect(fillRowTokens({ requester: '@row.missing' }, { id: 'o1' })).toBeNull()
	})
})
