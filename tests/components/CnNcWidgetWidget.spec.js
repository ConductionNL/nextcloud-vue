/**
 * Tests for the `nc-widget` dashboard widget renderer (cn-widget-library).
 *
 * Covers the empty state when no widget is configured, the native fast-path
 * via the `OCA.Dashboard` global, and the self-registering registry entry.
 */

import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnNcWidgetWidget from '@/components/CnNcWidgetWidget/CnNcWidgetWidget.vue'
import { resetNcDashboardWidgetList } from '@/utils/ncDashboardWidgetList.js'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(() => Promise.resolve({ status: 200, data: {} })) },
}))

describe('CnNcWidgetWidget renderer', () => {
	beforeEach(() => {
		resetNcDashboardWidgetList()
	})

	afterEach(() => {
		if (global.window) {
			delete global.window.OCA
		}
	})

	it('shows the empty state when no widgetId is configured', () => {
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: {} } })
		const state = wrapper.find('.cn-nc-widget-widget__state')
		expect(state.exists()).toBe(true)
		expect(state.text()).toContain('No widget selected')
	})

	it('mounts natively when OCA.Dashboard exposes a callback', async () => {
		const meta = { title: 'Calls' }
		const callback = jest.fn()
		meta.callback = callback
		global.window.OCA = {
			Dashboard: {
				getWidget: () => meta,
			},
		}
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'pipelinq-calls' } } })
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.mode).toBe('native')
		expect(callback).toHaveBeenCalled()
		// Nextcloud's OCA.Dashboard callback signature is `(el, { widget })`:
		// the DOM element first, then the metadata wrapped in a `{ widget }`
		// envelope (NOT passed bare) so consumers can destructure `{ widget }`
		// and read e.g. `widget.title`, or real widgets throw on `widget.title`.
		const [el, ctx] = callback.mock.calls[0]
		expect(el).toBeInstanceOf(global.window.HTMLElement)
		expect(ctx).toEqual({ widget: meta })
		expect(wrapper.text()).toContain('Calls')
	})

	it('falls back to the API list when an async native callback rejects', async () => {
		const callback = jest.fn(() => Promise.reject(new Error('boom')))
		global.window.OCA = {
			Dashboard: {
				getWidget: () => ({ title: 'Calls', callback }),
			},
		}
		// The API must actually return an item. `loadApiItems()` re-enters the
		// native path when the list comes back EMPTY (a widget with no
		// IAPIWidgetV2 provider must not render a false "no items" state), so
		// with the default empty payload the settled mode is `native` again and
		// this spec would be asserting a transient state.
		axios.get.mockResolvedValueOnce({
			status: 200,
			data: { ocs: { data: { 'pipelinq-calls': { items: [{ id: 'i1', title: 'Missed call' }] } } } },
		})
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'pipelinq-calls' } } })
		// Vue 3's `nextTick()` only awaits the scheduler flush — it no longer
		// implies every pending microtask (the callback's rejection handler, then
		// the awaited axios GET inside the fallback) has run. Under Vue 2 the
		// nextTick + Promise.resolve chain happened to cover them; here it lands
		// mid-fallback and reads a stale `native`. flushPromises drains them all.
		await flushPromises()
		expect(wrapper.vm.mode).toBe('api')
		expect(axios.get).toHaveBeenCalled()
	})

	it('says the widget cannot be shown here when the items API has no entry for it', async () => {
		// The shape measured on a real instance for the Tasks app's widget,
		// which implements only IWidget: the widget-items response has NO key
		// for it. `data` is an empty list, not a map holding an empty list.
		axios.get.mockResolvedValueOnce({ status: 200, data: { ocs: { data: [] } } })
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'tasks' } } })
		await flushPromises()

		const state = wrapper.find('.cn-nc-widget-widget__state')
		expect(state.text()).toContain('can only be shown on the Nextcloud dashboard')
		expect(state.text()).not.toContain('No items available')
	})

	it('lists the items of a widget that only the v1 items API serves (nc-widget-v1-items)', async () => {
		// The shape measured on Nextcloud 34 for the Recommendations app's
		// widget (itemApiVersions [1]): v2 answers with no entry for it, v1
		// answers with a flat list of items.
		axios.get.mockClear()
		axios.get.mockResolvedValueOnce({ status: 200, data: { ocs: { data: [] } } })
		axios.get.mockResolvedValueOnce({
			status: 200,
			data: { ocs: { data: { recommendations: [{ title: 'Yellow idea.odp', subtitle: '', link: '/f/66', sinceId: '1' }] } } },
		})
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'recommendations' } } })
		await flushPromises()

		expect(axios.get.mock.calls[0][0]).toContain('/apps/dashboard/api/v2/widget-items')
		expect(axios.get.mock.calls[1][0]).toContain('/apps/dashboard/api/v1/widget-items')
		expect(wrapper.find('[data-testid="nc-widget-unsupported"]').exists()).toBe(false)
		expect(wrapper.findAll('.cn-nc-widget-widget__item')).toHaveLength(1)
		expect(wrapper.text()).toContain('Yellow idea.odp')
	})

	it('does not ask v1 when v2 has an entry for the widget (nc-widget-v1-items)', async () => {
		axios.get.mockClear()
		axios.get.mockResolvedValueOnce({
			status: 200,
			data: { ocs: { data: { mail: { items: [{ id: 'm1', title: 'Hello' }] } } } },
		})
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'mail' } } })
		await flushPromises()

		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(wrapper.text()).toContain('Hello')
	})

	it('still says the widget cannot be shown here when v1 fails too (nc-widget-v1-items)', async () => {
		axios.get.mockResolvedValueOnce({ status: 200, data: { ocs: { data: [] } } })
		axios.get.mockRejectedValueOnce(new Error('network'))
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'tasks' } } })
		await flushPromises()

		expect(wrapper.find('[data-testid="nc-widget-unsupported"]').exists()).toBe(true)
	})

	it('asks only v1 for a widget that declares only the v1 items API (nc-widget-declared-item-api)', async () => {
		axios.get.mockClear()
		global.window.OCA = { Dashboard: { widgets: { recommendations: { title: 'Recommended files', itemApiVersions: [1] } } } }
		axios.get.mockResolvedValueOnce({
			status: 200,
			data: { ocs: { data: { recommendations: [{ title: 'Yellow idea.odp', subtitle: '', link: '/f/66', sinceId: '1' }] } } },
		})
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'recommendations' } } })
		await flushPromises()

		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(axios.get.mock.calls[0][0]).toContain('/apps/dashboard/api/v1/widget-items')
		expect(wrapper.find('[data-testid="nc-widget-unsupported"]').exists()).toBe(false)
		expect(wrapper.text()).toContain('Yellow idea.odp')
	})

	it('asks only v2 for a widget that declares v2 (nc-widget-declared-item-api)', async () => {
		axios.get.mockClear()
		global.window.OCA = { Dashboard: { widgets: { mail: { title: 'Mail', itemApiVersions: [1, 2] } } } }
		axios.get.mockResolvedValueOnce({
			status: 200,
			data: { ocs: { data: { mail: { items: [{ id: 'm1', title: 'Hello' }] } } } },
		})
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'mail' } } })
		await flushPromises()

		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(axios.get.mock.calls[0][0]).toContain('/apps/dashboard/api/v2/widget-items')
		expect(wrapper.text()).toContain('Hello')
	})

	it('asks nothing for a widget that declares no items API, and says it cannot be shown here (nc-widget-declared-item-api)', async () => {
		axios.get.mockClear()
		global.window.OCA = { Dashboard: { widgets: { tasks: { title: 'Tasks', itemApiVersions: [] } } } }
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'tasks' } } })
		await flushPromises()

		expect(axios.get).not.toHaveBeenCalled()
		expect(wrapper.find('[data-testid="nc-widget-unsupported"]').exists()).toBe(true)
	})

	it('mounts a widget that declares no items API natively when its callback is there (nc-widget-declared-item-api)', async () => {
		axios.get.mockClear()
		const callback = jest.fn()
		global.window.OCA = { Dashboard: { widgets: { tasks: { title: 'Tasks', itemApiVersions: [], callback } } } }
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'tasks', displayMode: 'horizontal' } } })
		await flushPromises()

		expect(axios.get).not.toHaveBeenCalled()
		expect(wrapper.vm.mode).toBe('native')
		expect(callback).toHaveBeenCalled()
	})

	it('keeps saying the widget cannot be shown here when its declared v1 has no entry (nc-widget-declared-item-api)', async () => {
		axios.get.mockClear()
		global.window.OCA = { Dashboard: { widgets: { recommendations: { itemApiVersions: [1] } } } }
		axios.get.mockResolvedValueOnce({ status: 200, data: { ocs: { data: [] } } })
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'recommendations' } } })
		await flushPromises()

		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(wrapper.find('[data-testid="nc-widget-unsupported"]').exists()).toBe(true)
	})

	it('shows the widget\'s own empty text for a widget that answers with an empty list (nextcloud-vue#3260)', async () => {
		// The shape measured for the Mail app's widget with an empty inbox:
		// the widget IS in the response, and it has nothing right now.
		axios.get.mockResolvedValueOnce({
			status: 200,
			data: { ocs: { data: { mail: { items: [], emptyContentMessage: 'No message found yet' } } } },
		})
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'mail' } } })
		await flushPromises()

		expect(wrapper.find('.cn-nc-widget-widget__state').text()).toContain('No message found yet')
		expect(wrapper.find('.cn-nc-widget-widget__state').text()).not.toContain('No items available')
		expect(wrapper.find('[data-testid="nc-widget-unsupported"]').exists()).toBe(false)
	})

	it('does not blame the app when the request itself failed', async () => {
		// A failed request says nothing about whether the widget can serve
		// items, so it must not produce a claim about the app.
		axios.get.mockRejectedValueOnce(new Error('network'))
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'tasks' } } })
		await flushPromises()

		expect(wrapper.find('[data-testid="nc-widget-unsupported"]').exists()).toBe(false)
		expect(wrapper.find('.cn-nc-widget-widget__state').text()).toContain('No items available')
	})
})

describe('nc-widget registry registration', () => {
	it('emits loaded once its items request settles, and at once with nothing to fetch (widget-placeholder-shape task 6)', async () => {
		const empty = mount(CnNcWidgetWidget, { propsData: { content: {} } })
		await flushPromises()
		expect(empty.emitted('loaded')).toHaveLength(1)

		axios.get.mockResolvedValueOnce({ status: 200, data: { ocs: { data: { 'pipelinq-calls': [] } } } })
		const wrapper = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'pipelinq-calls' } } })
		await flushPromises()
		expect(wrapper.emitted('loaded')).toHaveLength(1)
	})

	it('registers the nc-widget type after importing the renderer index', () => {
		let mod
		jest.isolateModules(() => {
			require('@/components/CnNcWidgetWidget/index.js')
			mod = require('@/components/CnWidgetGrid/dashboardWidgetRegistry.js')
		})
		const entry = mod.getWidgetTypeEntry('nc-widget')
		expect(entry).not.toBeNull()
		expect(entry.renderer).toBeTruthy()
		expect(entry.defaultContent).toMatchObject({ widgetId: '', displayMode: 'vertical' })
	})
})
