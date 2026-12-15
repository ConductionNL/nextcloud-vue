/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * env-commercial-ncvue option 8: `emptyAction { label, route }` puts a link
 * under the empty state of CnDataTable (and so CnWidgetObjectTable) and
 * CnChartWidget. Without it the empty state is as before.
 */
const { mount } = require('@vue/test-utils')
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default
const CnWidgetObjectTable = require('../../src/components/CnWidgetObjectTable/CnWidgetObjectTable.vue').default

function router() {
	return {
		resolve: jest.fn((to) => ({ href: '/apps/demo/#/' + (to.name || '') })),
		push: jest.fn(() => Promise.resolve()),
	}
}

describe('emptyAction', () => {
	it('CnDataTable shows no link without it', () => {
		const wrapper = mount(CnDataTable, { propsData: { rows: [], columns: [{ key: 'title', label: 'Title' }] } })
		expect(wrapper.find('[data-testid="cn-empty-action"]').exists()).toBe(false)
	})

	it('CnDataTable links a URL under the empty text', () => {
		const wrapper = mount(CnDataTable, {
			propsData: { rows: [], columns: [{ key: 'title', label: 'Title' }], emptyAction: { label: 'Add a lead', route: '/apps/pipelinq/leads/new' } },
		})
		const link = wrapper.find('[data-testid="cn-empty-action"]')
		expect(link.exists()).toBe(true)
		expect(link.attributes('href')).toBe('/apps/pipelinq/leads/new')
		expect(link.text()).toBe('Add a lead')
	})

	it('CnDataTable follows a router location in the app router', async () => {
		const $router = router()
		const wrapper = mount(CnDataTable, {
			propsData: { rows: [], columns: [{ key: 'title', label: 'Title' }], emptyAction: { label: 'Add a lead', route: { name: 'lead-new' } } },
			global: { mocks: { $router } },
			mocks: { $router },
		})
		const link = wrapper.find('[data-testid="cn-empty-action"]')
		expect(link.attributes('href')).toBe('/apps/demo/#/lead-new')
		await link.trigger('click')
		expect($router.push).toHaveBeenCalledWith({ name: 'lead-new' })
	})

	it('CnDataTable shows no link without a label or a route', () => {
		const wrapper = mount(CnDataTable, {
			propsData: { rows: [], columns: [{ key: 'title', label: 'Title' }], emptyAction: { label: '', route: '/x' } },
		})
		expect(wrapper.find('[data-testid="cn-empty-action"]').exists()).toBe(false)
	})

	it('CnWidgetObjectTable forwards it to the table', () => {
		const wrapper = mount(CnWidgetObjectTable, {
			propsData: { rows: [], columns: [{ key: 'title', label: 'Title' }], emptyAction: { label: 'Add a lead', route: '/apps/pipelinq/leads/new' } },
		})
		expect(wrapper.findComponent(CnDataTable).props('emptyAction')).toEqual({ label: 'Add a lead', route: '/apps/pipelinq/leads/new' })
	})
})
