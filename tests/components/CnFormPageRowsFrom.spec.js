/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/form-lines-rows-from/specs/form-page/spec.md
 */
jest.mock('../../src/utils/rowsFrom.js', () => ({
	...jest.requireActual('../../src/utils/rowsFrom.js'),
	loadRowsFrom: jest.fn(),
}))

import { loadRowsFrom, ROW_SOURCE_KEY } from '../../src/utils/rowsFrom.js'
import { flush, mountForm } from '../support/formPageHarness.js'

const orders = { key: 'poIds', type: 'array', label: 'Orders' }
const lines = {
	key: 'lines',
	type: 'lines',
	label: 'Lines',
	rowsFrom: { register: 'proc', schema: 'poLine', filter: { poId: '@answer.poIds' }, map: { item: 'description' } },
	fields: [
		{ key: 'item', type: 'string', label: 'Item' },
		{ key: 'received', type: 'number', label: 'Received' },
	],
}
const entry = (id, item) => ({ id, values: { item } })

describe('CnFormPage rowsFrom', () => {
	beforeEach(() => loadRowsFrom.mockReset())

	it('shows one row per source record with the mapped sub-fields filled', async () => {
		loadRowsFrom.mockResolvedValue([entry('l-1', 'Pens'), entry('l-2', 'Paper')])
		const w = mountForm({ fields: [orders, lines] })
		await flush()
		expect(loadRowsFrom).toHaveBeenCalledWith(lines.rowsFrom, expect.objectContaining({ lines: expect.any(Array) }))
		expect(w.vm.formData.lines).toEqual([
			{ item: 'Pens', [ROW_SOURCE_KEY]: 'l-1' },
			{ item: 'Paper', [ROW_SOURCE_KEY]: 'l-2' },
		])
	})

	it('reads the source again when the answer it names changes, keeping edited rows of orders still picked', async () => {
		loadRowsFrom.mockResolvedValueOnce([entry('l-1', 'Pens'), entry('l-2', 'Paper')])
		const w = mountForm({ fields: [orders, lines] })
		await flush()
		w.vm.formData.lines = w.vm.formData.lines.map((row, i) => (i === 0 ? { ...row, received: 5 } : row))
		loadRowsFrom.mockResolvedValueOnce([entry('l-1', 'Pens'), entry('l-3', 'Ink')])
		w.vm.formData.poIds = ['po-1', 'po-3']
		await flush()
		expect(w.vm.formData.lines).toEqual([
			{ item: 'Pens', received: 5, [ROW_SOURCE_KEY]: 'l-1' },
			{ item: 'Ink', [ROW_SOURCE_KEY]: 'l-3' },
		])
	})

	it('a source that answers nothing leaves an empty row and the form usable', async () => {
		loadRowsFrom.mockResolvedValue([])
		const w = mountForm({ fields: [orders, lines] })
		await flush()
		expect(w.vm.formData.lines).toEqual([{}])
	})

	it('does not send the source key on submit', async () => {
		loadRowsFrom.mockResolvedValue([entry('l-1', 'Pens')])
		const w = mountForm({ fields: [orders, lines] })
		await flush()
		expect(w.vm.effectivePayload.lines).toEqual([{ item: 'Pens' }])
	})
})
