/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * layout-phone-width task 3: a dashboard reflows to one column at phone width
 * by default; a page's own `columnOpts` wins and `responsive: false` opts out.
 *
 * @spec openspec/changes/layout-phone-width/specs/phone-width-layout/spec.md#requirement-a-dashboard-reflows-to-one-column-at-phone-width
 */
import { mount } from '@vue/test-utils'
import CnDashboardPage from '@/components/CnDashboardPage/CnDashboardPage.vue'

jest.mock('gridstack', () => ({ GridStack: { init: jest.fn() } }), { virtual: true })
jest.mock('gridstack/dist/gridstack.min.css', () => ({}), { virtual: true })

const stubs = {
	CnDashboardGrid: { name: 'CnDashboardGrid', template: '<div class="grid-stub" />', props: ['layout', 'editable', 'columns', 'columnOpts', 'cellHeight', 'margin', 'float'] },
	CnWidgetWrapper: { template: '<div><slot /></div>' },
	NcButton: { template: '<button><slot /></button>' },
	NcEmptyContent: { template: '<div />' },
	NcLoadingIcon: { template: '<div />' },
}

const widgets = [
	{ id: 'a', type: 'text', content: { text: 'a' } },
	{ id: 'b', type: 'text', content: { text: 'b' } },
	{ id: 'c', type: 'text', content: { text: 'c' } },
]
const layout = [
	{ id: '1', widgetId: 'a', gridX: 0, gridY: 0, gridWidth: 4, gridHeight: 2 },
	{ id: '2', widgetId: 'b', gridX: 4, gridY: 0, gridWidth: 4, gridHeight: 2 },
	{ id: '3', widgetId: 'c', gridX: 8, gridY: 0, gridWidth: 4, gridHeight: 2 },
]

/**
 * @param {object} extra extra props
 * @return {object|null} the columnOpts the grid receives
 */
function gridOpts(extra = {}) {
	const wrapper = mount(CnDashboardPage, { propsData: { widgets, layout, ...extra }, stubs })
	return wrapper.findComponent({ name: 'CnDashboardGrid' }).props('columnOpts')
}

describe('CnDashboardPage responsive columns', () => {
	it('reflows to one column in reading order below 640px by default', () => {
		expect(gridOpts()).toEqual({ columnMax: 12, breakpoints: [{ w: 640, c: 1 }], layout: 'list', breakpointForWindow: true })
	})

	it('keeps the page column count as the maximum', () => {
		expect(gridOpts({ columns: 6 }).columnMax).toBe(6)
	})

	it('keeps fixed columns when responsive is false', () => {
		expect(gridOpts({ responsive: false })).toBeNull()
	})

	it('passes a page-supplied columnOpts through untouched', () => {
		const own = { breakpoints: [{ w: 900, c: 2 }], layout: 'moveScale' }
		expect(gridOpts({ columnOpts: own })).toEqual(own)
	})

	it('lets columnOpts null mean fixed columns even when responsive', () => {
		expect(gridOpts({ columnOpts: null })).toBeNull()
	})
})
