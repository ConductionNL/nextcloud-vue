/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * The row-actions column widens to its widest row's actions. The stylesheet
 * sizes it for one 34px menu button (66px on the board look); a row with
 * inline buttons (`rowInlineActions`) needs more, and under the board index's
 * fixed layout the buttons painted past the column and the card (pipelinq
 * walk-in queue at 1280px).
 *
 * @spec openspec/changes/index-row-inline-actions/specs/index-row-inline-actions/spec.md#requirement-the-actions-column-holds-its-inline-buttons
 */

jest.mock('@nextcloud/router', () => ({ generateUrl: (p) => `/index.php${p}` }))
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))

const { mount } = require('@vue/test-utils')
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default

const rows = [{ id: '1', title: 'A' }, { id: '2', title: 'B' }]
const stubs = { CnCellRenderer: { props: ['value'], template: '<span class="cell">{{ value }}</span>' } }

/**
 * Mount a table with a row-actions slot.
 *
 * @return {object} The mounted wrapper.
 */
function mountTable() {
	return mount(CnDataTable, {
		propsData: { rows, columns: [{ key: 'title', label: 'Title' }] },
		scopedSlots: { 'row-actions': '<div class="actions">x</div>' },
		stubs,
		// Attached, so getComputedStyle reads the cells' padding.
		attachTo: document.body,
	})
}

/**
 * Give each actions cell's content a width and the header cell a width.
 *
 * @param {object} wrapper The mounted table.
 * @param {number[]} contentWidths Content width per body row.
 * @param {number} headerWidth The header cell's laid-out width.
 * @return {void}
 */
function layout(wrapper, contentWidths, headerWidth) {
	wrapper.findAll('tbody td.cn-table-col--actions').forEach((td, i) => {
		const child = td.element.firstElementChild
		Object.defineProperty(child, 'scrollWidth', { configurable: true, value: contentWidths[i] })
		td.element.style.paddingLeft = '16px'
		td.element.style.paddingRight = '16px'
	})
	const th = wrapper.find('thead th.cn-table-col--actions').element
	th.getBoundingClientRect = () => ({ width: headerWidth })
}

describe('CnDataTable actions column width', () => {
	afterEach(() => {
		document.body.innerHTML = ''
	})

	it('widens the header cell to the widest row of inline buttons plus padding', async () => {
		const wrapper = mountTable()
		layout(wrapper, [120, 160.4], 66)
		wrapper.vm.measureActionsColumn()
		await wrapper.vm.$nextTick()
		const th = wrapper.find('thead th.cn-table-col--actions').element
		expect(th.style.width).toBe('193px')
		expect(th.style.minWidth).toBe('193px')
	})

	it('leaves a menu-only column at the stylesheet width', async () => {
		const wrapper = mountTable()
		layout(wrapper, [34, 34], 66)
		wrapper.vm.measureActionsColumn()
		await wrapper.vm.$nextTick()
		expect(wrapper.find('thead th.cn-table-col--actions').element.style.width).toBe('')
	})

	it('follows the rows once widened, and drops the width when nothing is measured', async () => {
		const wrapper = mountTable()
		layout(wrapper, [160, 160], 66)
		wrapper.vm.measureActionsColumn()
		await wrapper.vm.$nextTick()
		layout(wrapper, [200, 100], 192)
		wrapper.vm.measureActionsColumn()
		await wrapper.vm.$nextTick()
		const th = wrapper.find('thead th.cn-table-col--actions').element
		expect(th.style.width).toBe('232px')
		layout(wrapper, [0, 0], 232)
		wrapper.vm.measureActionsColumn()
		await wrapper.vm.$nextTick()
		expect(th.style.width).toBe('')
	})
})
