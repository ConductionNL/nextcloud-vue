const { mount } = require('@vue/test-utils')
/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * When every column but the title declares a width, the title column takes the
 * spare width in the board's fixed layout instead of 18%. With all columns
 * sized, the spare width went to every column, and the selection and icon
 * columns grew with the screen (dossiq#5826, DqOrganisaties).
 */
const fs = require('fs')
const path = require('path')
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default

const css = fs.readFileSync(path.join(__dirname, '../../src/css/look-board-index.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/**
 * @param {Array<object>} columns The columns.
 * @return {object} The wrapper.
 */
function mountTable(columns) {
	return mount(CnDataTable, { propsData: { columns, rows: [{ id: '1', name: 'Acme', kvk: '1', place: 'Utrecht' }], rowKey: 'id' } })
}

describe('CnDataTable — title takes the rest', () => {
	it('marks the table when only the title column is unsized', () => {
		const wrapper = mountTable([{ key: 'name', label: 'Name' }, { key: 'kvk', label: 'KVK', width: '130px' }, { key: 'place', label: 'Place', width: '116px' }])
		expect(wrapper.find('table').classes()).toContain('cn-data-table--title-takes-rest')
	})

	it('does not mark it when another column is unsized, or the title is sized', () => {
		expect(mountTable([{ key: 'name', label: 'Name' }, { key: 'kvk', label: 'KVK' }]).find('table').classes())
			.not.toContain('cn-data-table--title-takes-rest')
		expect(mountTable([{ key: 'name', label: 'Name', width: '250px' }, { key: 'kvk', label: 'KVK', width: '130px' }]).find('table').classes())
			.not.toContain('cn-data-table--title-takes-rest')
	})

	it('leaves such a title head unsized in the board layout', () => {
		const at = css.indexOf('th.cn-table-head--title {')
		const head = css.slice(css.lastIndexOf('}', at) + 1, at)
		expect(head).toContain(':not(.cn-data-table--title-takes-rest)')
	})
})
