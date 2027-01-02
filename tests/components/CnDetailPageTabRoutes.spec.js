/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `tabRoutes`: the open tab is the route's `tab` param, so `/projects/12/board`
 * opens the Board tab, switching tabs changes the path, and a `?_tab=<id>`
 * link still opens its tab.
 *
 * @spec openspec/changes/page-shell-custom-widget/specs/page-shell/spec.md#requirement-tabs-can-be-addressed-by-path
 */

import { shallowMount } from '@vue/test-utils'
import CnDetailPage from '../../src/components/CnDetailPage/CnDetailPage.vue'

/**
 * Mount the detail page with a router that records what it is asked to do.
 *
 * @param {object} [props] Props to merge in.
 * @param {object} [params] The route's params besides `id`.
 * @param {object} [query] The address's query.
 * @return {object} The wrapper, plus the push and replace spies.
 */
function mountPage(props = {}, params = {}, query = {}) {
	const push = jest.fn().mockResolvedValue(undefined)
	const replace = jest.fn().mockResolvedValue(undefined)
	const wrapper = shallowMount(CnDetailPage, {
		props: { title: 'Project', objectId: '12', subscribe: false, tabRoutes: true, ...props },
		global: {
			stubs: { teleport: true },
			mocks: {
				t: (_app, str) => str,
				$route: { name: 'project-detail', params: { id: '12', ...params }, query },
				$router: { push, replace },
			},
		},
	})
	return { wrapper, push, replace }
}

describe('CnDetailPage with tabRoutes', () => {
	it('reads the open tab from the route param', () => {
		const { wrapper } = mountPage({}, { tab: 'board' })

		expect(wrapper.vm.requestedTabFromAddress()).toBe('board')
	})

	it('still reads a _tab link when the path names no tab', () => {
		const { wrapper } = mountPage({}, {}, { _tab: 'board' })

		expect(wrapper.vm.requestedTabFromAddress()).toBe('board')
	})

	it('writes the chosen tab as the route param and drops _tab', () => {
		const { wrapper, push } = mountPage({}, { tab: 'overview' }, { _tab: 'overview', q: 'x' })

		wrapper.vm.onTabChange('board')

		expect(push).toHaveBeenCalledWith({ name: 'project-detail', params: { id: '12', tab: 'board' }, query: { q: 'x' } })
	})

	it('writes nothing when the path already names the tab', () => {
		const { wrapper, push, replace } = mountPage({}, { tab: 'board' })

		wrapper.vm.onTabChange('board')

		expect(push).not.toHaveBeenCalled()
		expect(replace).not.toHaveBeenCalled()
	})

	it('publishes the address channel as path-addressed', () => {
		const { wrapper } = mountPage()
		const channel = wrapper.vm.$.provides.cnDetailTabAddress

		expect(channel.enabled).toBe(true)
		expect(channel.byPath).toBe(true)
	})
})
