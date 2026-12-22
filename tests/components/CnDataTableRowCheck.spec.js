/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `rowCheck` adds a leading check column, apart from the selection column:
 * a 44 px button per row, named "Complete {title}" or "Reopen {title}",
 * that emits `row-check` with the state the user asks for (widget-chrome,
 * REQ-WCH-005). The table saves nothing itself.
 */

jest.mock('@nextcloud/router', () => ({
	generateUrl: (p) => `/index.php${p}`,
}))
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))

const { mount } = require('@vue/test-utils')
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default

const rows = [
	{ id: 'a', title: 'Offerte sturen', status: 'open' },
	{ id: 'b', title: 'Factuur nakijken', status: 'done' },
]
const columns = [{ key: 'title', label: 'Title' }]

function table(props = {}) {
	return mount(CnDataTable, {
		propsData: { rows, columns, rowCheck: { field: 'status', doneValue: 'done' }, ...props },
		stubs: { CnCellRenderer: { props: ['value'], template: '<span>{{ value }}</span>' } },
	})
}

describe('CnDataTable — rowCheck', () => {
	it('draws no check column without rowCheck', () => {
		const wrapper = table({ rowCheck: null })
		expect(wrapper.findAll('[data-testid="cn-row-check"]')).toHaveLength(0)
		expect(wrapper.findAll('th.cn-table-col--check')).toHaveLength(0)
	})

	it('draws one checkbox button per row, its state from the field', () => {
		const boxes = table().findAll('[data-testid="cn-row-check"]')
		expect(boxes).toHaveLength(2)
		expect(boxes.at(0).attributes('role')).toBe('checkbox')
		expect(boxes.at(0).attributes('aria-checked')).toBe('false')
		expect(boxes.at(1).attributes('aria-checked')).toBe('true')
		expect(boxes.at(1).classes()).toContain('cn-row-check--done')
	})

	it('names each box by its row title and what it does', () => {
		const labels = table().findAll('[data-testid="cn-row-check"]').map((b) => b.attributes('aria-label'))
		expect(labels).toEqual(['Complete Offerte sturen', 'Reopen Factuur nakijken'])
	})

	it('reads the title from titleKey when given', () => {
		const wrapper = table({ rows: [{ id: 'x', name: 'Bel terug', status: 'open' }], columns: [{ key: 'name', label: 'Name' }], rowCheck: { field: 'status', doneValue: 'done', titleKey: 'name' } })
		expect(wrapper.find('[data-testid="cn-row-check"]').attributes('aria-label')).toBe('Complete Bel terug')
	})

	it('emits row-check with the state asked for, and no row-click', async () => {
		const wrapper = table()
		await wrapper.findAll('[data-testid="cn-row-check"]').at(0).trigger('click')
		await wrapper.findAll('[data-testid="cn-row-check"]').at(1).trigger('click')
		expect(wrapper.emitted('row-check')).toEqual([
			[{ row: rows[0], checked: true }],
			[{ row: rows[1], checked: false }],
		])
		expect(wrapper.emitted('row-click')).toBeUndefined()
	})

	it('counts the check column in the leading columns, beside selection', () => {
		const wrapper = table({ selectable: true })
		const first = wrapper.find('tbody tr').findAll('td')
		expect(first.at(0).classes()).toContain('cn-table-col--checkbox')
		expect(first.at(1).classes()).toContain('cn-table-col--check')
	})
})
