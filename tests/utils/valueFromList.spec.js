/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/specs/index-page/spec.md#requirement-a-scope-can-show-a-column-for-a-field-of-the-type-it-picks
 */
import { valueFromList } from '../../src/utils/valueFromList.js'

const row = { properties: [{ name: 'wijk', value: 'Noord' }, { name: 'bouwkosten', value: '120000' }], other: 'x' }

describe('valueFromList', () => {
	it('answers the value of the matching entry', () => {
		expect(valueFromList(row, { element: 'properties', match: { name: 'bouwkosten' } })).toBe('120000')
	})

	it('reads another value key', () => {
		expect(valueFromList({ answers: [{ field: 'wijk', answer: 'Zuid' }] }, { element: 'answers', match: { field: 'wijk' }, value: 'answer' })).toBe('Zuid')
	})

	it('answers undefined without a match, a list or a spec', () => {
		expect(valueFromList(row, { element: 'properties', match: { name: 'none' } })).toBeUndefined()
		expect(valueFromList(row, { element: 'other', match: { name: 'wijk' } })).toBeUndefined()
		expect(valueFromList(row, null)).toBeUndefined()
		expect(valueFromList(null, { element: 'properties' })).toBeUndefined()
	})
})
