/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnDataMatrix — a `tristate` column cycles yes, no and unknown
 * (data-matrix-page-widget).
 */
import { mount } from '@vue/test-utils'
import CnDataMatrix from '@/components/CnDataMatrix/CnDataMatrix.vue'

const columns = [{ key: 'ok', label: 'Meets', type: 'tristate' }]

const value = (wrapper, rowId) => wrapper.find(`td[data-row-id="${rowId}"] .cn-data-matrix__cell-value`)

describe('CnDataMatrix tristate', () => {
	test('shows yes, no and unknown', () => {
		const wrapper = mount(CnDataMatrix, { props: { columns, rows: [{ id: 1, ok: true }, { id: 2, ok: false }, { id: 3, ok: null }] } })
		expect([1, 2, 3].map((id) => value(wrapper, id).text())).toEqual(['Yes', 'No', 'Unknown'])
		expect(wrapper.find('td[data-row-id="1"]').classes()).toContain('cn-data-matrix__cell--yes')
		expect(wrapper.find('td[data-row-id="2"]').classes()).toContain('cn-data-matrix__cell--no')
	})

	test('a click moves each state on, without an input', async () => {
		const wrapper = mount(CnDataMatrix, { props: { columns, rows: [{ id: 1, ok: true }, { id: 2, ok: false }, { id: 3 }] } })
		for (const id of [1, 2, 3]) {
			await value(wrapper, id).trigger('click')
		}
		expect(wrapper.find('td input').exists()).toBe(false)
		expect(wrapper.emitted('cell-edit').map(([edit]) => edit.value)).toEqual([false, null, true])
	})

	test('Enter cycles from the keyboard; a read-only matrix does not', async () => {
		const wrapper = mount(CnDataMatrix, { props: { columns, rows: [{ id: 1, ok: null }] } })
		await value(wrapper, 1).trigger('keydown', { key: 'Enter' })
		expect(wrapper.emitted('cell-edit')[0][0]).toMatchObject({ rowId: 1, colKey: 'ok', value: true })
		const locked = mount(CnDataMatrix, { props: { columns, rows: [{ id: 1, ok: null }], readOnly: true } })
		await value(locked, 1).trigger('click')
		expect(locked.emitted('cell-edit')).toBeUndefined()
	})
})
