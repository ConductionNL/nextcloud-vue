/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * An actions cell that holds only its closed, icon-only actions menu fits the
 * stylesheet's width, so the table skips its style and layout reads (perf:
 * every row's cell was read on each measurement). A cell with inline actions,
 * a named menu or other content is still measured. The slots below draw the
 * markup NcActions renders (the jest suite mocks @nextcloud/vue).
 *
 * @spec openspec/specs/index-row-inline-actions/spec.md#requirement-the-actions-column-holds-its-inline-buttons
 */

jest.mock('@nextcloud/router', () => ({ generateUrl: (p) => `/index.php${p}` }))
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))

const { mount } = require('@vue/test-utils')
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default

const rows = [{ id: '1', title: 'A' }, { id: '2', title: 'B' }]
const stubs = { CnCellRenderer: { props: ['value'], template: '<span class="cell">{{ value }}</span>' } }

// NcActions closed, with no menuName: the popover root and its icon toggle.
const CLOSED_MENU = '<div class="action-item action-item--default-popover action-item--tertiary"><button aria-label="Actions"><span class="icon" /></button></div>'
// NcActions with `inline`: the inline buttons beside the menu.
const INLINE = '<div class="action-items action-item--tertiary"><button>Open</button><div class="action-item"><button aria-label="Actions" /></div></div>'
// NcActions with a menuName: the toggle carries text.
const NAMED_MENU = '<div class="action-item action-item--default-popover"><button>Acties</button></div>'

/**
 * Mount a table whose row-actions slot is the given template.
 *
 * @param {string} slot The row-actions slot template.
 * @return {object} The mounted wrapper.
 */
function mountTable(slot) {
	return mount(CnDataTable, {
		propsData: { rows, columns: [{ key: 'title', label: 'Title' }] },
		scopedSlots: { 'row-actions': slot },
		stubs,
		attachTo: document.body,
	})
}

/**
 * Give each actions cell's content a width and the header cell a width.
 *
 * @param {object} wrapper The mounted table.
 * @param {number} content The content width of every cell.
 * @return {void}
 */
function layout(wrapper, content) {
	wrapper.findAll('tbody td.cn-table-col--actions').forEach((td) => {
		Object.defineProperty(td.element.firstElementChild, 'scrollWidth', { configurable: true, value: content })
	})
	wrapper.find('thead th.cn-table-col--actions').element.getBoundingClientRect = () => ({ width: 66 })
}

describe('CnDataTable actions column, menu-only cells', () => {
	afterEach(() => {
		document.body.innerHTML = ''
		jest.restoreAllMocks()
	})

	it('reads no style from a cell that holds only a closed icon menu', async () => {
		const wrapper = mountTable(CLOSED_MENU)
		layout(wrapper, 150)
		const spy = jest.spyOn(window, 'getComputedStyle')
		wrapper.vm.measureActionsColumn()
		await wrapper.vm.$nextTick()
		expect(spy).not.toHaveBeenCalled()
		expect(wrapper.find('thead th.cn-table-col--actions').element.style.width).toBe('')
	})

	it.each([
		['inline actions', INLINE],
		['a named menu', NAMED_MENU],
		['other content', '<div class="actions"><button>Open</button><button>Reply</button></div>'],
	])('still measures a cell with %s', async (name, slot) => {
		const wrapper = mountTable(slot)
		layout(wrapper, 150)
		const spy = jest.spyOn(window, 'getComputedStyle')
		wrapper.vm.measureActionsColumn()
		await wrapper.vm.$nextTick()
		expect(spy).toHaveBeenCalled()
		expect(wrapper.find('thead th.cn-table-col--actions').element.style.width).toBe('150px')
	})
})
