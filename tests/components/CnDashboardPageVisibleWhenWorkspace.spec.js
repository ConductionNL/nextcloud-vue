/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A dashboard widget's `visibleWhen` endpoint may name the page's workspace
 * (`@workspace.<key>`), as its own endpointSource may. Before, the page read the
 * condition without its context, so the token was filled empty
 * (`.../year//progress`, 404) and the widget could not hide on the workspace's data
 * (found live on dossiq's SupervisionPlan).
 */

import { flushPromises, mount } from '@vue/test-utils'
import CnDashboardPage from '@/components/CnDashboardPage/CnDashboardPage.vue'
import { registerDashboardWidget } from '@/components/CnWidgetGrid/dashboardWidgetRegistry.js'

jest.mock('gridstack', () => ({ GridStack: { init: jest.fn() } }), { virtual: true })
jest.mock('gridstack/dist/gridstack.min.css', () => ({}), { virtual: true })

registerDashboardWidget('test-vw-workspace', { renderer: { template: '<div />' }, form: {}, defaultContent: {}, displayName: 'N', icon: 'X' })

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

const shown = (wrapper) => wrapper.findAll('.cell').map((c) => c.attributes('data-wid'))

describe('CnDashboardPage — a widget visibleWhen that names the workspace', () => {
	let urls
	beforeEach(() => {
		urls = []
		global.fetch = jest.fn((url) => {
			urls.push(url)
			const year = (String(url).match(/year\/(\d*)\/progress/) || [])[1]
			return Promise.resolve({ ok: year !== '', status: year ? 200 : 404, json: () => Promise.resolve({ count: year === '2026' ? 3 : 0 }) })
		})
	})
	afterEach(() => {
		delete global.fetch
	})

	it('fills @workspace.<key> in the endpoint and re-asks when the workspace changes', async () => {
		const wrapper = mount(CnDashboardPage, {
			propsData: {
				widgets: [
					{ id: 'year', type: 'workspace-filter', content: { style: 'chips', writes: '@workspace.year', default: '2026', options: [{ value: '2026' }, { value: '2025' }] } },
					{ id: 'forecast', type: 'test-vw-workspace', visibleWhen: { endpoint: '/apps/dossiq/api/plan/year/@workspace.year/progress', field: 'count', op: 'gt', value: 0 } },
				],
				layout: [{ id: '1', widgetId: 'forecast', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 4 }],
			},
			stubs,
		})
		await flushPromises()
		expect(urls.some((u) => String(u).endsWith('/apps/dossiq/api/plan/year/2026/progress'))).toBe(true)
		expect(urls.some((u) => String(u).includes('year//progress'))).toBe(false)
		expect(shown(wrapper)).toEqual(['forecast'])

		wrapper.vm.workspaceContext.year = '2025'
		await flushPromises()
		expect(urls.some((u) => String(u).endsWith('/apps/dossiq/api/plan/year/2025/progress'))).toBe(true)
		expect(shown(wrapper)).toEqual([])
	})

	it('does not re-ask a condition whose url the workspace change leaves alone', async () => {
		const wrapper = mount(CnDashboardPage, {
			propsData: {
				widgets: [
					{ id: 'year', type: 'workspace-filter', content: { style: 'chips', writes: '@workspace.year', default: '2026', options: [{ value: '2026' }] } },
					{ id: 'forecast', type: 'test-vw-workspace', visibleWhen: { endpoint: '/apps/dossiq/api/plan/year/@workspace.year/progress', field: 'count', op: 'gt', value: 0 } },
				],
				layout: [{ id: '1', widgetId: 'forecast', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 4 }],
			},
			stubs,
		})
		await flushPromises()
		const asked = urls.length
		wrapper.vm.workspaceContext.other = 'x'
		await flushPromises()
		expect(urls.length).toBe(asked)
	})
})
