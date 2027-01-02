/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/form-lines-rows-from/specs/form-page/spec.md
 */
jest.mock('../../src/composables/useEndpointSource.js', () => ({
	fetchEndpointSource: jest.fn(),
}))

import { fetchEndpointSource } from '../../src/composables/useEndpointSource.js'
import { isRowsFrom, loadRowsFrom, mergeRowsFrom, ROW_SOURCE_KEY, withoutRowSource } from '../../src/utils/rowsFrom.js'

const from = { register: 'proc', schema: 'poLine', filter: { poId: '@answer.poIds' }, map: { item: 'description', ordered: 'qty.ordered' } }

describe('rowsFrom', () => {
	beforeEach(() => fetchEndpointSource.mockReset())

	it('needs a source and a map', () => {
		expect(isRowsFrom(from)).toBe(true)
		expect(isRowsFrom({ register: 'a', schema: 'b' })).toBe(false)
		expect(isRowsFrom({ map: { a: 'b' } })).toBe(false)
		expect(isRowsFrom(null)).toBe(false)
	})

	it('reads the source once per picked value and maps dot-paths', async () => {
		fetchEndpointSource
			.mockResolvedValueOnce([{ id: 'l-1', description: 'Pens', qty: { ordered: 10 } }])
			.mockResolvedValueOnce([{ id: 'l-2', description: 'Paper', qty: { ordered: 3 } }])
		const rows = await loadRowsFrom(from, { poIds: ['po-1', 'po-2'] })
		expect(fetchEndpointSource).toHaveBeenCalledTimes(2)
		expect(fetchEndpointSource.mock.calls.map((c) => c[0].params.poId)).toEqual(['po-1', 'po-2'])
		expect(rows).toEqual([
			{ id: 'l-1', values: { item: 'Pens', ordered: 10 } },
			{ id: 'l-2', values: { item: 'Paper', ordered: 3 } },
		])
	})

	it('a failing read gives no rows for that value and does not throw', async () => {
		fetchEndpointSource.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce([{ id: 'l-2', description: 'Paper' }])
		const rows = await loadRowsFrom(from, { poIds: ['po-1', 'po-2'] })
		expect(rows.map((r) => r.id)).toEqual(['l-2'])
	})

	it('a record that comes twice is one row', async () => {
		fetchEndpointSource.mockResolvedValue([{ id: 'l-1', description: 'Pens' }])
		const rows = await loadRowsFrom(from, { poIds: ['po-1', 'po-2'] })
		expect(rows).toHaveLength(1)
	})

	it('merges: keeps edits, drops removed records, adds new ones, keeps hand-added rows', () => {
		const current = [
			{ item: 'Pens', received: 5, [ROW_SOURCE_KEY]: 'l-1' },
			{ item: 'Gone', [ROW_SOURCE_KEY]: 'l-9' },
			{ item: 'By hand' },
		]
		const loaded = [{ id: 'l-1', values: { item: 'Pens' } }, { id: 'l-3', values: { item: 'Ink' } }]
		expect(mergeRowsFrom(current, loaded)).toEqual([
			{ item: 'Pens', received: 5, [ROW_SOURCE_KEY]: 'l-1' },
			{ item: 'By hand' },
			{ item: 'Ink', [ROW_SOURCE_KEY]: 'l-3' },
		])
	})

	it('merges: the blank opening rows give way to loaded rows, and come back when nothing is loaded', () => {
		expect(mergeRowsFrom([{}], [{ id: 'l-1', values: { item: 'Pens' } }])).toEqual([{ item: 'Pens', [ROW_SOURCE_KEY]: 'l-1' }])
		expect(mergeRowsFrom([{ item: 'x', [ROW_SOURCE_KEY]: 'l-1' }], [], 2)).toEqual([{}, {}])
	})

	it('strips the source key', () => {
		expect(withoutRowSource({ item: 'x', [ROW_SOURCE_KEY]: 'l-1' })).toEqual({ item: 'x' })
		expect(withoutRowSource({ item: 'x' })).toEqual({ item: 'x' })
	})
})
