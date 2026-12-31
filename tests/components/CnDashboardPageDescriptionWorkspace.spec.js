/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A description source may name the page's workspace: dossiq's supervision
 * plan reads the line of the year its year control picked.
 *
 * @spec openspec/specs/dashboard-description-source/spec.md#requirement-a-description-source-follows-the-pages-workspace
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnDashboardPage from '@/components/CnDashboardPage/CnDashboardPage.vue'
import { invalidateEndpointSourceCache } from '@/composables/useEndpointSource.js'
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

const yearControl = { id: 'year', type: 'workspace-filter', content: { style: 'chips', writes: '@workspace.year', default: '2026', options: [{ value: '2026' }, { value: '2025' }] } }
const source = { url: '/apps/dossiq/api/supervision-plans/year/@workspace.year/progress', path: 'description' }

/**
 * Mount the plan page.
 *
 * @param {object} props Extra props.
 * @return {Promise<object>} The wrapper.
 */
async function mountWith(props) {
	const wrapper = mount(CnDashboardPage, {
		propsData: { title: 'Toezichtplan', description: 'Planned and completed inspections', widgets: [yearControl], layout: [], ...props },
		stubs,
	})
	await flushPromises()
	return wrapper
}

describe('CnDashboardPage: a description source that names the workspace', () => {
	beforeEach(() => {
		axios.get.mockReset()
		invalidateEndpointSourceCache()
		axios.get.mockImplementation((url) => {
			const year = (String(url).match(/year\/(\d*)\/progress/) || [])[1]
			if (year === '2026') {
				return Promise.resolve({ data: { description: 'Plan 2026 · as of October 2026' } })
			}
			if (year === '2025') {
				return Promise.resolve({ data: { description: 'Plan 2025 · closed' } })
			}
			return Promise.reject(new Error('404'))
		})
	})

	it('reads the url with the workspace filled', async () => {
		const wrapper = await mountWith({ descriptionSource: source })
		expect(axios.get).toHaveBeenCalledWith('/index.php/apps/dossiq/api/supervision-plans/year/2026/progress', { params: {} })
		expect(axios.get.mock.calls.some(([url]) => url.includes('@workspace') || url.includes('year//'))).toBe(false)
		expect(wrapper.vm.subtitleText).toBe('Plan 2026 · as of October 2026')
	})

	it('reads again when a page control changes the year', async () => {
		const wrapper = await mountWith({ descriptionSource: source })
		wrapper.vm.workspaceContext.year = '2025'
		await flushPromises()
		expect(axios.get).toHaveBeenLastCalledWith('/index.php/apps/dossiq/api/supervision-plans/year/2025/progress', { params: {} })
		expect(wrapper.vm.subtitleText).toBe('Plan 2025 · closed')
	})

	it('shows the manifest description when the new year has no line', async () => {
		const wrapper = await mountWith({ descriptionSource: source })
		wrapper.vm.workspaceContext.year = '2024'
		await flushPromises()
		expect(wrapper.vm.subtitleText).toBe('Planned and completed inspections')
	})

	it('waits for a workspace value the url names before it reads', async () => {
		const later = { ...yearControl, content: { ...yearControl.content, default: undefined } }
		const wrapper = await mountWith({ widgets: [later], descriptionSource: source })
		expect(axios.get).not.toHaveBeenCalled()
		expect(wrapper.vm.subtitleText).toBe('Planned and completed inspections')
		wrapper.vm.workspaceContext = { ...wrapper.vm.workspaceContext, year: '2026' }
		await flushPromises()
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(axios.get).toHaveBeenCalledWith('/index.php/apps/dossiq/api/supervision-plans/year/2026/progress', { params: {} })
		expect(wrapper.vm.subtitleText).toBe('Plan 2026 · as of October 2026')
	})

	it('reads a url without tokens once, whatever the workspace does', async () => {
		axios.get.mockResolvedValue({ data: { text: '9 items are with you' } })
		const wrapper = await mountWith({ descriptionSource: { url: '/apps/pipelinq/api/worklist/summary' } })
		wrapper.vm.workspaceContext.year = '2025'
		await flushPromises()
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(wrapper.vm.subtitleText).toBe('9 items are with you')
	})

	it('shares its read with a component asking the filled url', async () => {
		const wrapper = await mountWith({ descriptionSource: source })
		await expect(wrapper.vm.sharedDescriptionRead('/apps/dossiq/api/supervision-plans/year/2026/progress')).resolves.toEqual({ description: 'Plan 2026 · as of October 2026' })
		expect(axios.get).toHaveBeenCalledTimes(1)
	})
})
