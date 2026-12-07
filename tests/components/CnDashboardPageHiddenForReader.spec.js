/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A page whose every widget is hidden for the reader says so. dossiq's
 * Procesanalyse declares its widgets for controllers; a coordinator who
 * reached the page saw only its header over a blank page, which reads as
 * broken. The page now shows an empty state naming why.
 */

// Apexcharts is stubbed globally via jest.config.js moduleNameMapper.

import { flushPromises, mount } from '@vue/test-utils'
import CnDashboardPage from '@/components/CnDashboardPage/CnDashboardPage.vue'
import { registerDashboardWidget } from '@/components/CnWidgetGrid/dashboardWidgetRegistry.js'
import { readVisibleWhenValue } from '@/utils/visibleWhen.js'
jest.mock('gridstack', () => ({ GridStack: { init: jest.fn() } }), { virtual: true })
jest.mock('gridstack/dist/gridstack.min.css', () => ({}), { virtual: true })
jest.mock('@/utils/visibleWhen.js', () => ({
	...jest.requireActual('@/utils/visibleWhen.js'),
	readVisibleWhenValue: jest.fn(),
}))

const renderer = { template: '<div class="rend" />' }
registerDashboardWidget('test-hidden-for-reader', { renderer, form: {}, defaultContent: {}, displayName: 'N', icon: 'X' })

const stubs = {
	CnDashboardGrid: {
		template: '<div><div v-for="it in layout" :key="it.id" class="cell" :data-wid="it.widgetId"><slot name="widget" :item="it" /></div></div>',
		props: ['layout', 'editable', 'columns', 'cellHeight', 'margin'],
	},
	CnWidgetWrapper: { props: ['flush', 'showTitle', 'title'], template: '<div class="ww"><slot /></div>' },
	NcButton: { template: '<button><slot /></button>' },
	NcEmptyContent: { template: '<div />' },
	NcLoadingIcon: { template: '<div class="loading" />' },
}

const AUDIENCE = { endpoint: '/apps/x/api/widget-visibility', field: 'visible.w', op: 'eq', value: true }

/**
 * @param {Array<object>} widgets The widget defs.
 * @return {object} The wrapper.
 */
function mountWith(widgets) {
	return mount(CnDashboardPage, {
		propsData: {
			widgets,
			layout: widgets.map((widget, i) => ({ id: String(i + 1), widgetId: widget.id, gridX: (i % 2) * 6, gridY: 0, gridWidth: 6, gridHeight: 4 })),
		},
		stubs,
	})
}

const notice = (wrapper) => wrapper.find('[data-testid="cn-dashboard-page-hidden-for-reader"]')

describe('CnDashboardPage — every widget hidden for the reader', () => {
	beforeEach(() => readVisibleWhenValue.mockReset())

	it('says so when no widget is left to draw', async () => {
		readVisibleWhenValue.mockResolvedValue(false)
		const wrapper = mountWith([
			{ id: 'a', type: 'test-hidden-for-reader', visibleWhen: AUDIENCE },
			{ id: 'b', type: 'test-hidden-for-reader', visibleWhen: AUDIENCE },
		])
		await flushPromises()
		expect(wrapper.findAll('.cell')).toHaveLength(0)
		expect(notice(wrapper).exists()).toBe(true)
		const empty = notice(wrapper).findComponent({ name: 'CnEmptyContent' })
		expect(empty.props('name')).toBe('Nothing to show')
		expect(empty.props('description')).toBe('You only see the items for your groups')
	})

	it('stays away while one widget is shown', async () => {
		readVisibleWhenValue.mockResolvedValue(false)
		const wrapper = mountWith([
			{ id: 'a', type: 'test-hidden-for-reader', visibleWhen: AUDIENCE },
			{ id: 'b', type: 'test-hidden-for-reader' },
		])
		await flushPromises()
		expect(wrapper.findAll('.cell')).toHaveLength(1)
		expect(notice(wrapper).exists()).toBe(false)
	})

	it('stays away while the verdicts are not in', () => {
		readVisibleWhenValue.mockReturnValue(new Promise(() => {}))
		const wrapper = mountWith([
			{ id: 'a', type: 'test-hidden-for-reader', visibleWhen: AUDIENCE },
		])
		expect(notice(wrapper).exists()).toBe(false)
	})
})
