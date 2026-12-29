/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A column's `compute` derives its value from the row: a severity band and a
 * count from a related list (nextcloud-vue#3782).
 *
 * @spec openspec/changes/computed-fields-and-buckets/specs/computed-fields/spec.md
 */
const { mount } = require('@vue/test-utils')
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default

function cells(rows, columns) {
	const wrapper = mount(CnDataTable, {
		propsData: { rows, columns, rowKey: 'id' },
		stubs: { CnCellRenderer: { props: ['value'], template: '<span class="cell">{{ value }}</span>' } },
	})
	return wrapper.findAll('.cell').map((w) => w.text())
}

describe('CnDataTable: column compute', () => {
	it('shows a severity band computed from a score', () => {
		const severity = {
			key: 'severity',
			label: 'Severity',
			compute: { kind: 'band', field: 'cvss', bands: [{ min: 9, label: 'Critical' }, { min: 7, label: 'High' }, { label: 'Low' }] },
		}
		expect(cells([{ id: '1', cvss: 9.1 }, { id: '2', cvss: 7.5 }, { id: '3', cvss: 3 }], [severity]))
			.toEqual(['Critical', 'High', 'Low'])
	})

	it('shows a count from a related list, and an empty cell without the list', () => {
		const tasks = { key: 'taskCount', label: 'Tasks', compute: { kind: 'count', of: 'tasks' } }
		expect(cells([{ id: '1', tasks: [{}, {}, {}] }, { id: '2' }], [tasks])).toEqual(['3', ''])
	})
})
