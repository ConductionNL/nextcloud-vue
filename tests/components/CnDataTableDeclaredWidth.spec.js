/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * A column's declared `width` lifts the shared cell cap
 * (`--cn-table-cell-max-width`, 22rem) on the header cell as well as on the
 * body cell. Only the body cell took the width as its max, so under
 * `fixedLayout` (`table-layout: fixed`, where the header row sets the column
 * widths) a declared title width over ~362px was capped by the header, as
 * dossiq's DqZaaktypen case type column showed in a live pass.
 */

jest.mock('@nextcloud/router', () => ({ generateUrl: (p) => `/index.php${p}` }))
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))

const { mount } = require('@vue/test-utils')
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default

const rows = [{ id: '1', title: 'Omgevingsvergunning bouwen', domain: 'VTH' }]
const stubs = { CnCellRenderer: { props: ['value'], template: '<span class="cell">{{ value }}</span>' } }

/**
 * Mount a table whose first column declares a width.
 *
 * @param {object} extra Extra props.
 * @return {object} The mounted wrapper.
 */
function mountTable(extra = {}) {
	return mount(CnDataTable, {
		propsData: {
			rows,
			columns: [
				{ key: 'title', label: 'Case type', width: '480px' },
				{ key: 'domain', label: 'Domain' },
			],
			...extra,
		},
		stubs,
	})
}

describe('CnDataTable declared column width', () => {
	it.each([[{}], [{ fixedLayout: true }]])('sets width and max-width on the header cell (%o)', (extra) => {
		const th = mountTable(extra).find('thead tr').findAll('th').at(0)
		expect(th.element.style.width).toBe('480px')
		expect(th.element.style.maxWidth).toBe('480px')
	})

	it('keeps the declared width as the body cell max', () => {
		const td = mountTable().find('tbody tr').findAll('td').at(0)
		expect(td.element.style.maxWidth).toBe('480px')
	})

	it('leaves a column without a width to the shared cap', () => {
		const wrapper = mountTable()
		const th = wrapper.find('thead tr').findAll('th').at(1)
		const td = wrapper.find('tbody tr').findAll('td').at(1)
		expect(th.element.style.width).toBe('')
		expect(th.element.style.maxWidth).toBe('')
		expect(td.element.style.maxWidth).toBe('')
	})
})
