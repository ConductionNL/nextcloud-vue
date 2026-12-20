/**
 * CnNcWidgetWidget: a widget of a missing app says so (nextcloud-vue#2803),
 * and an empty widget uses its own words and "more" button (nextcloud-vue#3260).
 *
 * @spec openspec/specs/nc-widget/spec.md
 */

import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnNcWidgetWidget from '@/components/CnNcWidgetWidget/CnNcWidgetWidget.vue'
import { resetNcDashboardWidgetList } from '@/utils/ncDashboardWidgetList.js'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))

/**
 * Answer the items API and the widget list by URL.
 *
 * @param {object} answers `{ v2, v1, list }` OCS data per endpoint (undefined = request fails).
 * @return {void}
 */
function answer(answers) {
	axios.get.mockImplementation((url) => {
		const key = url.includes('/v2/widget-items') ? 'v2' : (url.includes('/v1/widget-items') ? 'v1' : (url.includes('/v1/widgets') ? 'list' : ''))
		if (!(key in answers) || answers[key] === undefined) {
			return Promise.reject(new Error('network'))
		}
		return Promise.resolve({ status: 200, data: { ocs: { data: answers[key] } } })
	})
}

const favorites = {
	id: 'favorites',
	title: 'Favorite files',
	buttons: [{ type: 'more', text: 'More favorites', link: '/apps/files/favorites' }],
}

describe('CnNcWidgetWidget: missing app and own empty words', () => {
	beforeEach(() => {
		resetNcDashboardWidgetList()
		axios.get.mockReset()
	})

	afterEach(() => {
		delete global.window.OCA
	})

	it('says the app is missing for a widget Nextcloud does not list', async () => {
		answer({ v2: [], v1: [], list: { favorites } })
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'mail-unread' } } })
		await flushPromises()

		const state = wrapper.find('[data-testid="nc-widget-not-registered"]')
		expect(state.exists()).toBe(true)
		expect(state.text()).toContain('not installed or not enabled')
		expect(wrapper.find('[data-testid="nc-widget-unsupported"]').exists()).toBe(false)
	})

	it('keeps the dashboard-only text for a listed widget without an items API', async () => {
		answer({ v2: [], v1: [], list: { tasks: { id: 'tasks', title: 'Tasks', buttons: [] } } })
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'tasks' } } })
		await flushPromises()

		expect(wrapper.find('[data-testid="nc-widget-unsupported"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="nc-widget-not-registered"]').exists()).toBe(false)
	})

	it('claims nothing about the app when the widget list does not answer', async () => {
		answer({ v2: [], v1: [] })
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'mail-unread' } } })
		await flushPromises()

		expect(wrapper.find('[data-testid="nc-widget-unsupported"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="nc-widget-not-registered"]').exists()).toBe(false)
	})

	it('does not ask the widget list for a widget on OCA.Dashboard', async () => {
		global.window.OCA = { Dashboard: { widgets: { tasks: { title: 'Tasks', itemApiVersions: [] } } } }
		answer({ list: {} })
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'tasks' } } })
		await flushPromises()

		expect(axios.get).not.toHaveBeenCalled()
		expect(wrapper.find('[data-testid="nc-widget-unsupported"]').exists()).toBe(true)
	})

	it('says the app is missing for an entry the host marks as not registered, without asking the list', async () => {
		global.window.OCA = { Dashboard: { getWidget: (id) => ({ id, itemApiVersions: [], registered: false }) } }
		answer({ list: {} })
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'sr-missing-app' } } })
		await flushPromises()

		expect(axios.get).not.toHaveBeenCalled()
		expect(wrapper.find('[data-testid="nc-widget-not-registered"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="nc-widget-unsupported"]').exists()).toBe(false)
	})

	it('shows the widget\'s own empty text and its "more" button', async () => {
		answer({ v2: { favorites: { items: [], emptyContentMessage: 'No favorites' } }, list: { favorites } })
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'favorites' } } })
		await flushPromises()

		const empty = wrapper.find('[data-testid="nc-widget-empty"]')
		expect(empty.text()).toContain('No favorites')
		expect(empty.text()).not.toContain('No items available')
		const more = wrapper.find('[data-testid="nc-widget-more"]')
		expect(more.text()).toBe('More favorites')
		expect(more.attributes('href')).toBe('/apps/files/favorites')
	})

	it('keeps "No items available" without an own text or button', async () => {
		answer({ v2: { notes: { items: [] } }, list: { notes: { id: 'notes', title: 'Notes', buttons: [{ type: 'new', text: 'New note', link: '/n' }] } } })
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'notes' } } })
		await flushPromises()

		expect(wrapper.find('[data-testid="nc-widget-empty"]').text()).toContain('No items available')
		expect(wrapper.find('[data-testid="nc-widget-more"]').exists()).toBe(false)
	})

	it('asks the widget list once for several widgets on the page', async () => {
		answer({ v2: { favorites: { items: [] }, notes: { items: [] } }, list: { favorites } })
		mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'favorites' } } })
		mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'notes' } } })
		await flushPromises()

		const listCalls = axios.get.mock.calls.filter(([url]) => url.includes('/v1/widgets'))
		expect(listCalls).toHaveLength(1)
	})

	it('does not ask the widget list when there are items', async () => {
		answer({ v2: { favorites: { items: [{ id: 'f1', title: 'Plan.odt' }] } }, list: { favorites } })
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'favorites' } } })
		await flushPromises()

		expect(wrapper.text()).toContain('Plan.odt')
		expect(axios.get.mock.calls.some(([url]) => url.includes('/v1/widgets'))).toBe(false)
	})
})
