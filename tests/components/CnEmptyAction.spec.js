/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `emptyAction: { label, route }` puts one call to action under the empty
 * state of a chart and of a table; without it the empty states are as before.
 */
jest.mock('../../src/composables/useDataSource.js', () => ({
	useDataSource: () => ({
		data: { value: null },
		loading: { value: false },
		error: { value: null },
		refetch: jest.fn(),
	}),
}))

import { mount } from '@vue/test-utils'
import CnChartWidget from '../../src/components/CnChartWidget/CnChartWidget.vue'
import CnDataTable from '../../src/components/CnDataTable/CnDataTable.vue'
import { loadApexCharts } from '../../src/components/CnChartWidget/apexChartsLoader.js'

beforeAll(() => loadApexCharts())

const router = {
	resolve: jest.fn((loc) => ({ href: `/app${typeof loc === 'string' ? loc : '/' + loc.name}` })),
	push: jest.fn(() => Promise.resolve()),
}

describe('CnChartWidget emptyAction', () => {
	beforeEach(() => jest.clearAllMocks())

	it('shows the action under the empty label and follows it in the app', async () => {
		const wrapper = mount(CnChartWidget, {
			propsData: { type: 'bar', series: [], emptyLabel: 'No deals yet', emptyAction: { label: 'New deal', route: { name: 'deal-new' } } },
			mocks: { $router: router },
		})
		const empty = wrapper.find('[data-testid="cn-chart-widget-empty"]')
		expect(empty.text()).toContain('No deals yet')
		const action = wrapper.find('[data-testid="cn-chart-widget-empty-action"]')
		expect(action.text()).toBe('New deal')
		expect(action.attributes('href')).toBe('/app/deal-new')
		await action.trigger('click', { button: 0 })
		expect(router.push).toHaveBeenCalledWith({ name: 'deal-new' })
	})

	it('shows no action without one', () => {
		const wrapper = mount(CnChartWidget, { propsData: { type: 'bar', series: [], emptyLabel: 'No deals yet' } })
		expect(wrapper.find('[data-testid="cn-chart-widget-empty"]').text()).toBe('No deals yet')
		expect(wrapper.find('[data-testid="cn-chart-widget-empty-action"]').exists()).toBe(false)
	})

	it('shows no action without a label', () => {
		const wrapper = mount(CnChartWidget, {
			propsData: { type: 'bar', series: [], emptyLabel: 'No deals yet', emptyAction: { route: '/deals' } },
		})
		expect(wrapper.find('[data-testid="cn-chart-widget-empty-action"]').exists()).toBe(false)
	})
})

describe('CnDataTable emptyAction', () => {
	it('shows the action under the empty text', () => {
		const wrapper = mount(CnDataTable, {
			propsData: { rows: [], columns: [{ key: 'title', label: 'Title' }], emptyText: 'No tickets', emptyAction: { label: 'New ticket', route: 'https://example.org/new' } },
		})
		const empty = wrapper.find('[data-testid="cn-object-list-empty"]')
		expect(empty.text()).toContain('No tickets')
		const action = wrapper.find('[data-testid="cn-data-table-empty-action"]')
		expect(action.text()).toBe('New ticket')
		expect(action.attributes('href')).toBe('https://example.org/new')
	})

	it('shows no action without one', () => {
		const wrapper = mount(CnDataTable, { propsData: { rows: [], columns: [{ key: 'title', label: 'Title' }], emptyText: 'No tickets' } })
		expect(wrapper.find('[data-testid="cn-data-table-empty-action"]').exists()).toBe(false)
	})
})

describe('emptyAction with a URL', () => {
	it('leaves a URL to the browser', async () => {
		jest.clearAllMocks()
		const wrapper = mount(CnChartWidget, {
			propsData: { type: 'bar', series: [], emptyLabel: 'No deals yet', emptyAction: { label: 'Open the CRM', route: '/apps/pipelinq/deals' } },
			mocks: { $router: router },
		})
		const action = wrapper.find('[data-testid="cn-chart-widget-empty-action"]')
		expect(action.attributes('href')).toBe('/apps/pipelinq/deals')
		await action.trigger('click', { button: 0 })
		expect(router.push).not.toHaveBeenCalled()
	})
})
