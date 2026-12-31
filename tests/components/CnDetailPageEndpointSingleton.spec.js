/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A detail page over a `sourceConfig.singleton` endpoint reads the one record
 * on a route without `:id` (nextcloud-vue#3765, endpoint-source-crud).
 */
const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}`, generateOcsUrl: (url) => `/ocs${url}` }))

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import CnDetailPage from '../../src/components/CnDetailPage/CnDetailPage.vue'

/**
 * Mount a detail page on the endpoint source without an object id.
 *
 * @param {object} sourceConfig The page's source config.
 * @return {object} The wrapper.
 */
function mountPage(sourceConfig) {
	return mount(CnDetailPage, {
		props: { title: 'Statement', entitySource: 'endpoint', sourceConfig },
		global: {
			stubs: {
				NcBreadcrumbs: { template: '<nav><slot /></nav>' },
				NcBreadcrumb: { props: ['name'], template: '<span>{{ name }}</span>' },
				CnDashboardGrid: { template: '<div />' },
				CnDetailWidgetHost: { template: '<div />' },
			},
		},
	})
}

beforeEach(() => {
	setActivePinia(createPinia())
	mockGet.mockReset()
})

describe('a detail page over a singleton endpoint', () => {
	it('reads the one record the endpoint returns', async () => {
		mockGet.mockResolvedValue({ data: { title: 'Accessibility statement', level: 'AA' } })
		const wrapper = mountPage({ url: '/apps/learniq/api/accessibility', singleton: true })
		await flushPromises()

		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/learniq/api/accessibility')
		expect(wrapper.vm.currentObject).toEqual({ title: 'Accessibility statement', level: 'AA' })
		expect(wrapper.vm.objectNotFound).toBe(false)
	})

	it('waits for the record before drawing the body and re-reads it on Refresh', async () => {
		mockGet.mockResolvedValue({ data: { title: 'Accessibility statement', level: 'AA' } })
		const wrapper = mountPage({ url: '/apps/learniq/api/accessibility', singleton: true })

		expect(wrapper.vm.selfFetchesRecord).toBe(true)
		expect(wrapper.vm.awaitingObject).toBe(true)
		await flushPromises()
		expect(wrapper.vm.awaitingObject).toBe(false)

		await wrapper.vm.onHeaderRefresh({ widgetId: 'page', title: 'Statement' })
		await flushPromises()
		expect(mockGet).toHaveBeenCalledTimes(2)
		expect(mockGet).toHaveBeenLastCalledWith('/index.php/apps/learniq/api/accessibility')
	})

	it('reads nothing without an id when the page is not a singleton', async () => {
		const wrapper = mountPage({ url: '/apps/x/api/y/{id}' })
		await flushPromises()

		expect(mockGet).not.toHaveBeenCalledWith(expect.stringContaining('/apps/x/api/y'))
		expect(wrapper.vm.currentObject).toBeNull()
	})
})
