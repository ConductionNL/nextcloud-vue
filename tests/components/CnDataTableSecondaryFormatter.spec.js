/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `columns[].secondaryFormatter` draws a column's second line through a host
 * cell formatter (board PqServices "Geboekt op": the resource-type pills over
 * the "Vaardigheid burgerzaken · 3 resources passen" line).
 *
 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-table-column-carries-a-secondary-line
 */
const { mount } = require('@vue/test-utils')
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default

function mountTable(column, formatters) {
	return mount(CnDataTable, {
		propsData: { rows: [{ id: 's1', types: ['staff'], skills: ['civil'] }], columns: [{ key: 'types', label: 'Booked on', ...column }], rowKey: 'id' },
		provide: formatters ? { cnFormatters: formatters } : {},
		stubs: { CnCellRenderer: { props: ['value'], template: '<span class="cell">{{ value }}</span>' } },
	})
}

const lines = (w) => w.findAll('[data-testid="cn-cell-secondary"]').map((x) => x.text())

describe('CnDataTable — a secondary line through a formatter', () => {
	it('draws what the named formatter answers, with the value, row and options', () => {
		const match = jest.fn((value, row, property, options) => `${row.skills[0]} · ${value.length} ${options.unit}`)
		const w = mountTable({ secondaryFormatter: 'match', secondaryFormatterOptions: { unit: 'fit' } }, { match })
		expect(lines(w)).toEqual(['civil · 1 fit'])
		expect(match.mock.calls[0][1]).toEqual({ id: 's1', types: ['staff'], skills: ['civil'] })
	})

	it('wins over secondary', () => {
		const w = mountTable({ secondary: '{skills}', secondaryFormatter: 'match' }, { match: () => 'from formatter' })
		expect(lines(w)).toEqual(['from formatter'])
	})

	it('draws nothing for an unknown formatter or an empty answer', () => {
		expect(lines(mountTable({ secondaryFormatter: 'missing' }))).toEqual([])
		expect(lines(mountTable({ secondaryFormatter: 'empty' }, { empty: () => '' }))).toEqual([])
	})
})
