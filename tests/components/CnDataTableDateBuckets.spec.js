/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A table with `dateBuckets` shows its rows under Overdue, This week and
 * Later headings by a date field (nextcloud-vue#3782).
 *
 * @spec openspec/changes/computed-fields-and-buckets/specs/computed-fields/spec.md#requirement-an-index-can-group-rows-into-buckets
 */
const { mount } = require('@vue/test-utils')
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default

function day(offset) {
	const date = new Date()
	date.setDate(date.getDate() + offset)
	date.setHours(12, 0, 0, 0)
	return date.toISOString()
}

const COLUMNS = [{ key: 'title', label: 'Title' }]
const BUCKETS = {
	field: 'due',
	buckets: [{ key: 'overdue', label: 'Overdue', before: 0 }, { key: 'week', label: 'This week', before: 7 }, { key: 'later', label: 'Later' }],
	noDateLabel: 'No date',
}
const ROWS = [
	{ id: 'a', title: 'Later task', due: day(30) },
	{ id: 'b', title: 'Late task', due: day(-3) },
	{ id: 'c', title: 'Undated task', due: null },
	{ id: 'd', title: 'Soon task', due: day(2) },
]

function mountTable(props) {
	return mount(CnDataTable, {
		propsData: { rows: ROWS, columns: COLUMNS, rowKey: 'id', ...props },
		stubs: { CnCellRenderer: { props: ['value'], template: '<span class="cell">{{ value }}</span>' } },
	})
}

describe('CnDataTable: dateBuckets', () => {
	it('shows a heading per bucket and the rows under it', () => {
		const wrapper = mountTable({ dateBuckets: BUCKETS })
		expect(wrapper.findAll('[data-testid="cn-table-group"]').map((w) => w.find('.cn-table-group__title').text()))
			.toEqual(['Overdue', 'This week', 'Later', 'No date'])
		expect(wrapper.findAll('.cell').map((w) => w.text()))
			.toEqual(['Late task', 'Soon task', 'Later task', 'Undated task'])
	})

	it('leaves the rows as they are without the prop', () => {
		const wrapper = mountTable({})
		expect(wrapper.findAll('[data-testid="cn-table-group"]')).toHaveLength(0)
		expect(wrapper.findAll('.cell').map((w) => w.text()))
			.toEqual(['Later task', 'Late task', 'Undated task', 'Soon task'])
	})

	it('shows no headings while the table is reorderable', () => {
		const wrapper = mountTable({ dateBuckets: BUCKETS, reorderable: true })
		expect(wrapper.findAll('[data-testid="cn-table-group"]')).toHaveLength(0)
	})
})
