/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * dossiq#6402: a case keeps its case type's own fields as `properties:
 * [{ name, value }]`; a column `fromList` shows one of them.
 *
 * @spec openspec/specs/index-page/spec.md#requirement-a-scope-can-show-a-column-for-a-field-of-the-type-it-picks
 */
const { mount } = require('@vue/test-utils')
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default

const COLUMN = { key: 'welstandsgebied', label: 'Welstandsgebied', fromList: { element: 'properties', match: { name: 'welstandsgebied' }, value: 'value' } }

function cellOf(row) {
	const wrapper = mount(CnDataTable, {
		propsData: { rows: [{ id: '1', ...row }], columns: [COLUMN], rowKey: 'id' },
		stubs: { CnCellRenderer: { props: ['value'], template: '<span class="cell">{{ value }}</span>' } },
	})
	return wrapper.find('.cell').exists() ? wrapper.find('.cell').text() : ''
}

describe('CnDataTable fromList', () => {
	it('shows the value of the matching entry', () => {
		expect(cellOf({ properties: [{ name: 'bouwkosten', value: '1' }, { name: 'welstandsgebied', value: 'Centrum' }] })).toBe('Centrum')
	})

	it('shows nothing when the case does not answer the field', () => {
		expect(cellOf({ properties: [] })).toBe('')
		expect(cellOf({})).toBe('')
	})
})
