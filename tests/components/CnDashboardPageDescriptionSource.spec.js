/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A dashboard's description can come from an app endpoint: PqMijnWerk reads
 * "Dinsdag 7 oktober 2026 · negen items liggen bij jou: ...", the date from
 * `greeting: "date"` and the summary from the app.
 *
 * @spec openspec/specs/dashboard-description-source/spec.md#requirement-a-dashboards-description-can-come-from-an-endpoint
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnDashboardPage from '@/components/CnDashboardPage/CnDashboardPage.vue'
import { fetchEndpointSource, invalidateEndpointSourceCache } from '@/composables/useEndpointSource.js'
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
		propsData: { title: 'Mijn werk', widgets: [], layout: [], ...props },
		stubs,
	})
	await flushPromises()
	return wrapper
}

describe('CnDashboardPage: a description from an endpoint', () => {
	beforeEach(() => {
		axios.get.mockReset()
		invalidateEndpointSourceCache()
	})

	it('reads the description the endpoint answers', async () => {
		axios.get.mockResolvedValue({ data: { text: '9 items are with you' } })
		const wrapper = await mountWith({ description: 'Your work', descriptionSource: { url: '/apps/pipelinq/api/worklist/summary' } })
		expect(axios.get).toHaveBeenCalledWith('/index.php/apps/pipelinq/api/worklist/summary', { params: {} })
		expect(wrapper.vm.subtitleText).toBe('9 items are with you')
	})

	it('keeps the manifest description when the endpoint fails', async () => {
		axios.get.mockRejectedValue(new Error('down'))
		const wrapper = await mountWith({ description: 'Your work', descriptionSource: { url: '/apps/pipelinq/api/worklist/summary' } })
		expect(wrapper.vm.subtitleText).toBe('Your work')
	})

	it('shares its one read with a component asking the same url', async () => {
		axios.get.mockResolvedValue({ data: { availabilityLine: 'You are available', agentProfile: { isAvailable: true } } })
		const wrapper = await mountWith({ descriptionSource: { url: '/apps/pipelinq/api/kcc-werkplek/state', path: 'availabilityLine' } })
		const shared = wrapper.vm.sharedDescriptionRead('/index.php/apps/pipelinq/api/kcc-werkplek/state')
		await expect(shared).resolves.toEqual({ availabilityLine: 'You are available', agentProfile: { isAvailable: true } })
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(wrapper.vm.subtitleText).toBe('You are available')
	})

	it('serves a widget whose endpointSource reads the same url from its one read', async () => {
		axios.get.mockResolvedValue({ data: { text: '9 items are with you', week: { done: 4 } } })
		const wrapper = await mountWith({ descriptionSource: { url: '/apps/pipelinq/api/worklist/grouped' } })
		const week = await fetchEndpointSource({ url: '/apps/pipelinq/api/worklist/grouped', responsePath: 'week' }, {})
		expect(week).toEqual({ done: 4 })
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(wrapper.vm.subtitleText).toBe('9 items are with you')
	})

	it('joins a widget read of the same url that started first', async () => {
		axios.get.mockResolvedValue({ data: { text: 'Joined' } })
		const widgetRead = fetchEndpointSource({ url: '/apps/pipelinq/api/worklist/grouped' }, {})
		const wrapper = await mountWith({ descriptionSource: { url: '/index.php/apps/pipelinq/api/worklist/grouped' } })
		await widgetRead
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(wrapper.vm.subtitleText).toBe('Joined')
	})

	it('answers null for another url or a page without a source', async () => {
		axios.get.mockResolvedValue({ data: { text: 'x' } })
		const wrapper = await mountWith({ descriptionSource: { url: '/apps/pipelinq/api/worklist/summary' } })
		expect(wrapper.vm.sharedDescriptionRead('/apps/pipelinq/api/kcc-werkplek/state')).toBeNull()
		const bare = await mountWith({ description: 'Plain' })
		expect(bare.vm.sharedDescriptionRead('/apps/pipelinq/api/kcc-werkplek/state')).toBeNull()
	})

	it('reads the source again on a refresh', async () => {
		axios.get.mockResolvedValueOnce({ data: { text: 'Unavailable' } }).mockResolvedValueOnce({ data: { text: 'Available' } })
		const wrapper = await mountWith({ descriptionSource: { url: '/apps/pipelinq/api/kcc-werkplek/state' } })
		expect(wrapper.vm.subtitleText).toBe('Unavailable')
		await wrapper.vm.refreshDescription()
		expect(axios.get).toHaveBeenCalledTimes(2)
		expect(wrapper.vm.subtitleText).toBe('Available')
	})
})
