/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * A synthetic column (key `__…`, such as CnIndexPage's follow column) is not
 * one of the page's columns: a page that declares none keeps the columns the
 * schema derives, beside it, and the synthetic column never names the row.
 * Before, the follow column alone counted as "the page declares columns",
 * and OpenRegister's tables page showed no data columns at all.
 *
 * @spec openspec/changes/record-star-follow-and-unread-on-screen/tasks.md#task-3.1
 */

jest.mock('@nextcloud/router', () => ({ generateUrl: (p) => `/index.php${p}` }))
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))

const { mount } = require('@vue/test-utils')
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default

const schema = {
	properties: {
		kenmerk: { type: 'string', title: 'Kenmerk' },
		omschrijving: { type: 'string', title: 'Omschrijving' },
	},
}
const rows = [{ id: '1', kenmerk: 'MOR-2026-04812', omschrijving: 'Losliggende stoeptegel', '@self': { unread: true } }]
const stubs = { CnCellRenderer: { props: ['value'], template: '<span class="cell">{{ value }}</span>' } }
const follow = { key: '__follow', label: '', sortable: false, width: '48px' }

describe('CnDataTable synthetic column', () => {
	it('keeps the schema columns beside a synthetic column', () => {
		const wrapper = mount(CnDataTable, { propsData: { rows, schema, columns: [follow] }, stubs })

		expect(wrapper.vm.effectiveColumns.map((c) => c.key)).toEqual(['__follow', 'kenmerk', 'omschrijving'])
	})

	it('does not name the row by the synthetic column', () => {
		const wrapper = mount(CnDataTable, { propsData: { rows, schema, columns: [follow] }, stubs })

		expect(wrapper.vm.titleColumnIndex).toBe(1)
	})

	it('keeps declared columns as they are', () => {
		const wrapper = mount(CnDataTable, { propsData: { rows, schema, columns: [follow, { key: 'omschrijving', label: 'Omschrijving' }] }, stubs })

		expect(wrapper.vm.effectiveColumns.map((c) => c.key)).toEqual(['__follow', 'omschrijving'])
		expect(wrapper.vm.titleColumnIndex).toBe(1)
	})

	it('still derives from the schema when nothing is declared', () => {
		const wrapper = mount(CnDataTable, { propsData: { rows, schema }, stubs })

		expect(wrapper.vm.effectiveColumns.map((c) => c.key)).toEqual(['kenmerk', 'omschrijving'])
		expect(wrapper.vm.titleColumnIndex).toBe(0)
	})
})
