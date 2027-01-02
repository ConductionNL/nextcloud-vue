/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A mounted index page finishes a hosted sign-in when the browser returns
 * to its path with `connected` in the query (nextcloud-vue#4005).
 *
 * @spec openspec/changes/index-connect-action/specs/manifest-actions/spec.md#requirement-an-index-page-finishes-a-hosted-sign-in-on-return
 */
import axios from '@nextcloud/axios'
import { showError } from '@nextcloud/dialogs'
import { flushPromises, mount } from '@vue/test-utils'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

jest.mock('@nextcloud/dialogs', () => ({ __esModule: true, showSuccess: jest.fn(), showError: jest.fn(), showInfo: jest.fn(), showWarning: jest.fn() }))
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { post: jest.fn(), put: jest.fn(), patch: jest.fn(), get: jest.fn(() => Promise.resolve({ data: {} })), delete: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: jest.fn((p) => `/nc${p}`), generateOcsUrl: jest.fn((p) => `/ocs${p}`), imagePath: jest.fn(() => '') }))

function mountPage(query, router) {
	return mount(CnIndexPage, {
		props: {
			title: 'Social accounts',
			schema: { title: 'Account', properties: { title: { title: 'Title' } } },
			objects: [{ id: 'acc-1' }],
			pagination: { page: 1, pages: 1, total: 1, limit: 20 },
			returnAction: '/apps/pipelinq/api/social-accounts/@objectId/attach',
		},
		global: {
			provide: { cnTranslate: (key) => key },
			mocks: {
				$router: router,
				$route: { query, params: { id: 'acc-1' }, name: 'SocialAccounts', path: '/social-accounts/acc-1' },
			},
			stubs: {
				CnActionsBar: true,
				CnSavedViewsControl: true,
				CnBuildiqEditButton: true,
				CnDataTable: true,
				CnCardGrid: true,
				CnPagination: true,
				CnContextMenu: true,
				CnRowActions: true,
				CnIndexSidebar: true,
				CnIcon: true,
			},
		},
	})
}

describe('CnIndexPage returnAction', () => {
	let router
	beforeEach(() => {
		axios.post.mockReset()
		axios.post.mockResolvedValue({ data: { ok: true } })
		showError.mockReset()
		router = { push: jest.fn(() => Promise.resolve()), replace: jest.fn(() => Promise.resolve()), resolve: (to) => ({ href: `/x/${to.name}` }) }
	})

	it('calls the returnAction once with the route id when the page opens with connected=ok', async () => {
		mountPage({ connected: 'ok' }, router)
		await flushPromises()

		const calls = axios.post.mock.calls.filter(([url]) => url.includes('/social-accounts/'))
		expect(calls).toHaveLength(1)
		expect(calls[0][0]).toBe('/nc/apps/pipelinq/api/social-accounts/acc-1/attach')
		expect(router.replace).toHaveBeenCalledWith(expect.objectContaining({ query: {} }))
	})

	it('shows an error and calls nothing when the sign-in was refused', async () => {
		mountPage({ connected: 'denied' }, router)
		await flushPromises()

		expect(axios.post.mock.calls.filter(([url]) => url.includes('/social-accounts/'))).toHaveLength(0)
		expect(showError).toHaveBeenCalled()
	})

	it('does nothing on a plain visit', async () => {
		mountPage({}, router)
		await flushPromises()

		expect(axios.post.mock.calls.filter(([url]) => url.includes('/social-accounts/'))).toHaveLength(0)
		expect(router.replace).not.toHaveBeenCalled()
	})
})

describe('a connect row action with visibleWhen', () => {
	it('is offered only on rows that meet it', () => {
		const router = { push: jest.fn(() => Promise.resolve()), replace: jest.fn(), resolve: (to) => ({ href: `/x/${to.name}` }) }
		const connect = { id: 'connect', label: 'Connect', type: 'connect', prepare: '/apps/pipelinq/api/social-accounts/@objectId/connect', start: '/apps/openregister/api/connect', visibleWhen: { field: 'status', op: 'eq', value: 'disconnected' } }
		const wrapper = mount(CnIndexPage, {
			props: {
				title: 'Social accounts',
				schema: { title: 'Account', properties: { status: { title: 'Status' } } },
				objects: [{ id: 'a', status: 'disconnected' }, { id: 'b', status: 'connected' }],
				pagination: { page: 1, pages: 1, total: 2, limit: 20 },
				showViewAction: false,
				showEditAction: false,
				showCopyAction: false,
				showDeleteAction: false,
				actions: [connect],
			},
			global: {
				provide: { cnTranslate: (key) => key },
				mocks: { $router: router, $route: { query: {}, params: {}, name: 'SocialAccounts', path: '/social-accounts' } },
				stubs: { CnActionsBar: true, CnSavedViewsControl: true, CnBuildiqEditButton: true, CnDataTable: true, CnCardGrid: true, CnPagination: true, CnContextMenu: true, CnRowActions: true, CnIndexSidebar: true, CnIcon: true },
			},
		})

		expect(wrapper.vm.primaryRowActionFor({ id: 'a', status: 'disconnected' })?.id).toBe('connect')
		expect(wrapper.vm.primaryRowActionFor({ id: 'b', status: 'connected' })).toBeNull()
	})
})

describe('a connect row action pressed on the page', () => {
	it('runs prepare and start through the page dispatcher and answers the consent URL', async () => {
		axios.post.mockReset()
		axios.post
			.mockResolvedValueOnce({ data: { provider: 'linkedin' } })
			.mockResolvedValueOnce({ data: { url: '/index.php/apps/openregister/consent/1' } })
		const router = { push: jest.fn(() => Promise.resolve()), replace: jest.fn(), resolve: (to) => ({ href: `/x/${to.name}` }) }
		const connect = { id: 'connect', label: 'Connect', type: 'connect', prepare: '/apps/pipelinq/api/social-accounts/@objectId/connect', start: '/apps/openregister/api/connect' }
		const wrapper = mount(CnIndexPage, {
			props: {
				title: 'Social accounts',
				schema: { title: 'Account', properties: { status: { title: 'Status' } } },
				objects: [{ id: 'a', status: 'disconnected' }],
				pagination: { page: 1, pages: 1, total: 1, limit: 20 },
				actions: [connect],
			},
			global: {
				provide: { cnTranslate: (key) => key },
				mocks: { $router: router, $route: { query: {}, params: {}, name: 'SocialAccounts', path: '/social-accounts' } },
				stubs: { CnActionsBar: true, CnSavedViewsControl: true, CnBuildiqEditButton: true, CnDataTable: true, CnCardGrid: true, CnPagination: true, CnContextMenu: true, CnRowActions: true, CnIndexSidebar: true, CnIcon: true },
			},
		})

		const action = wrapper.vm.mergedActions.find((a) => a.id === 'connect')
		expect(typeof action.handler).toBe('function')
		// jsdom cannot follow an address; the dispatcher spec proves the navigation.
		const result = await action.handler({ id: 'a', status: 'disconnected' })
		await flushPromises()

		expect(axios.post.mock.calls[0][0]).toBe('/nc/apps/pipelinq/api/social-accounts/a/connect')
		expect(axios.post.mock.calls[1]).toEqual(['/nc/apps/openregister/api/connect', { provider: 'linkedin' }])
		expect(result).toMatchObject({ ok: true, url: '/index.php/apps/openregister/consent/1' })
	})
})
