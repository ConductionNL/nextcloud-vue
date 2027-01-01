/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A dashboard's description reads through the shared endpoint cache, so a page
 * whose header sentence and a widget come from one endpoint sends one request.
 *
 * @spec openspec/specs/dashboard-description-source/spec.md#requirement-a-component-on-the-page-reuses-the-descriptions-read
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnDashboardPage from '@/components/CnDashboardPage/CnDashboardPage.vue'
import { fetchSharedResponse, invalidateEndpointSourceCache, resolveEndpointRequest } from '@/composables/useEndpointSource.js'
jest.mock('gridstack', () => ({ GridStack: { init: jest.fn() } }), { virtual: true })
jest.mock('gridstack/dist/gridstack.min.css', () => ({}), { virtual: true })
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => `/index.php${path}` }))
const axios = require('@nextcloud/axios').default

const stubs = {
	CnDashboardGrid: { template: '<div />', props: ['layout'] },
	CnWidgetWrapper: { template: '<div />' },
	NcButton: { template: '<button><slot /></button>' },
	NcEmptyContent: { template: '<div />' },
	NcLoadingIcon: { template: '<div />' },
}

/**
 * Mount a page with a description source.
 *
 * @param {object} props Extra props.
 * @return {Promise<object>} The wrapper.
 */
async function mountWith(props) {
	const wrapper = mount(CnDashboardPage, {
		propsData: { title: 'Page', widgets: [], layout: [], ...props },
		stubs,
	})
	await flushPromises()
	return wrapper
}

describe('CnDashboardPage: the description shares the endpoint cache', () => {
	beforeEach(() => {
		axios.get.mockReset()
		invalidateEndpointSourceCache()
	})

	it('sends one request when a widget reads the same url, each reading its own field', async () => {
		axios.get.mockResolvedValue({ data: { text: 'Nine items are with you', total: 9 } })
		const wrapper = await mountWith({ descriptionSource: { url: '/apps/pipelinq/api/worklist/summary' } })
		const widgetRequest = resolveEndpointRequest({ url: '/apps/pipelinq/api/worklist/summary' }, {})
		const widgetBody = await fetchSharedResponse(widgetRequest)

		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(wrapper.vm.subtitleText).toBe('Nine items are with you')
		expect(widgetBody.total).toBe(9)
	})

	it('fills a workspace token and reads again when the scope changes', async () => {
		axios.get.mockImplementation((url, opts) => Promise.resolve({ data: { text: `Scope ${/scope=(\w+)/.exec(url)[1]}`, opts } }))
		const wrapper = await mountWith({ descriptionSource: { url: '/apps/dossiq/api/summary?scope=@workspace.scope' } })
		wrapper.vm.workspaceContext.scope = 'team'
		await flushPromises()
		expect(axios.get).toHaveBeenLastCalledWith('/index.php/apps/dossiq/api/summary?scope=team', { params: {} })
		expect(wrapper.vm.subtitleText).toBe('Scope team')

		wrapper.vm.workspaceContext.scope = 'own'
		await flushPromises()
		expect(axios.get).toHaveBeenLastCalledWith('/index.php/apps/dossiq/api/summary?scope=own', { params: {} })
		expect(wrapper.vm.subtitleText).toBe('Scope own')
	})

	it('reads a tokenless url once and keeps the manifest description when the answer is unreadable', async () => {
		axios.get.mockRejectedValue(new Error('down'))
		const wrapper = await mountWith({ description: 'Your work', descriptionSource: { url: '/apps/pipelinq/api/worklist/summary' } })
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(wrapper.vm.subtitleText).toBe('Your work')
	})

	it('reads fresh on a refresh instead of the cached answer', async () => {
		axios.get.mockResolvedValueOnce({ data: { text: 'Before' } }).mockResolvedValueOnce({ data: { text: 'After' } })
		const wrapper = await mountWith({ descriptionSource: { url: '/apps/pipelinq/api/worklist/summary' } })
		expect(wrapper.vm.subtitleText).toBe('Before')
		await wrapper.vm.refreshDescription()
		expect(axios.get).toHaveBeenCalledTimes(2)
		expect(wrapper.vm.subtitleText).toBe('After')
	})
})
