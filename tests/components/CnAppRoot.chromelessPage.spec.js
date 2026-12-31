/**
 * A manifest page can own the whole window: `chrome: "none"`, or `public: true`
 * for a page an anonymous visitor opens with a token link. CnAppRoot (the shell)
 * draws no app navigation and no sidebar for such a page; the page itself does
 * not branch on the host.
 *
 * @spec openspec/changes/public-and-chromeless-pages/specs/app-root/spec.md
 */

import { mount } from '@vue/test-utils'
import { h } from 'vue'

jest.mock('@nextcloud/capabilities', () => ({ getCapabilities: jest.fn(() => ({})) }))
const CnAppRoot = require('../../src/components/CnAppRoot/CnAppRoot.vue').default

/**
 * A manifest with one menu entry and the two pages under test.
 *
 * @param {object} page Extra keys for the `Status` page.
 * @return {object} The manifest.
 */
function makeManifest(page = {}) {
	return {
		id: 'testapp',
		name: 'Test App',
		menu: [{ id: 'home', label: 'Home', route: 'Home' }],
		pages: [
			{ id: 'Home', type: 'custom', route: '/' },
			{ id: 'Status', type: 'custom', route: '/public/status/:token', ...page },
		],
	}
}

/**
 * Mount CnAppRoot on a route.
 *
 * @param {object} manifest The manifest.
 * @param {string} routeName The routed page id.
 * @param {object} slots Slots passed to CnAppRoot.
 * @return {object} The wrapper.
 */
function mountRoot(manifest, routeName, slots = {}) {
	return mount({
		render() {
			return h(CnAppRoot, { manifest, appId: 'testapp', translate: (k) => k, requiresApps: [] }, slots)
		},
	}, {
		mocks: { $route: { name: routeName, params: { token: 'secret-token' } } },
		stubs: { 'router-view': { template: '<div class="router-view-stub" />' } },
	})
}

const sidebar = () => h('aside', { class: 'page-sidebar' }, 'sidebar')

describe('CnAppRoot chromeless and public pages', () => {
	it('draws the navigation and sidebar for a normal page', () => {
		const wrapper = mountRoot(makeManifest(), 'Home', { sidebar })

		expect(wrapper.find('.cn-app-root__nav').exists()).toBe(true)
		expect(wrapper.find('.page-sidebar').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-app-root"]').classes()).not.toContain('cn-app-root--chromeless')
	})

	it('draws no navigation and no sidebar for a chrome:none page', () => {
		const wrapper = mountRoot(makeManifest({ chrome: 'none' }), 'Status', { sidebar })

		expect(wrapper.find('.cn-app-root__nav').exists()).toBe(false)
		expect(wrapper.find('.page-sidebar').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-app-root"]').classes()).toContain('cn-app-root--chromeless')
		expect(wrapper.find('.router-view-stub').exists()).toBe(true)
	})

	it('draws the anonymous shell for a public page', () => {
		const wrapper = mountRoot(makeManifest({ public: true }), 'Status', { sidebar })

		expect(wrapper.find('.cn-app-root__nav').exists()).toBe(false)
		expect(wrapper.find('.page-sidebar').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-app-root"]').classes()).toContain('cn-app-root--chromeless')
	})

	it('keeps the chrome of the other pages of an app with a public page', () => {
		const wrapper = mountRoot(makeManifest({ public: true }), 'Home', { sidebar })

		expect(wrapper.find('.cn-app-root__nav').exists()).toBe(true)
		expect(wrapper.find('.page-sidebar').exists()).toBe(true)
	})

	it('leaves the route token out of the rendered shell', () => {
		const wrapper = mountRoot(makeManifest({ public: true }), 'Status')

		expect(wrapper.html()).not.toContain('secret-token')
	})
})

describe('CnAppRoot navigation guard', () => {
	/**
	 * Mount CnAppRoot with a router stub that records its beforeEach hook.
	 *
	 * @param {object} page Extra keys for the `Status` page.
	 * @return {{guard: Function, handle: object}} The registered hook and the provided handle.
	 */
	function mountGuarded(page) {
		let hook = null
		let handle = null
		const Probe = {
			inject: ['cnNavigationGuard'],
			render() {
				handle = this.cnNavigationGuard
				return h('div')
			},
		}
		mount({
			render() {
				return h(CnAppRoot, { manifest: makeManifest(page), appId: 'testapp', translate: (k) => k, requiresApps: [] }, { menu: () => h(Probe) })
			},
		}, {
			mocks: {
				$route: { name: 'Status', params: {} },
				$router: {
					beforeEach: (fn) => {
						hook = fn
						return () => {}
					},
				},
			},
			stubs: { 'router-view': { template: '<div />' } },
		})
		return { guard: hook, handle }
	}

	it('keeps the router on a guarded page while the page holds', () => {
		const { guard, handle } = mountGuarded({ guard: true })

		handle.hold()
		expect(guard({ name: 'Home' }, { name: 'Status' })).toBe(false)

		handle.release()
		expect(guard({ name: 'Home' }, { name: 'Status' })).toBe(true)
	})

	it('never blocks the router from a page without the declaration', () => {
		const { guard, handle } = mountGuarded({})

		handle.hold()
		expect(guard({ name: 'Home' }, { name: 'Status' })).toBe(true)
	})
})

describe('CnAppRoot public page token', () => {
	const { buildHeaders } = require('../../src/utils/headers.js')

	it('sends the route token of a public page as the bearer credential', () => {
		const wrapper = mountRoot(makeManifest({ public: true }), 'Status')

		expect(buildHeaders().Authorization).toBe('Bearer secret-token')
		wrapper.unmount()
		expect(buildHeaders().Authorization).toBeUndefined()
	})

	it('sends no bearer on a normal page with a token parameter', () => {
		const wrapper = mountRoot(makeManifest(), 'Status')

		expect(buildHeaders().Authorization).toBeUndefined()
		wrapper.unmount()
	})
})

describe('CnAppRoot public page token on axios requests', () => {
	const axios = require('@nextcloud/axios').default

	it('adds the bearer to axios requests on a public page only, and redacts it from a failed one', async () => {
		const handlers = []
		const errorHandlers = []
		axios.interceptors = {
			request: {
				use: (fn) => handlers.push(fn) - 1,
				eject: (id) => { handlers[id] = null },
			},
			response: {
				use: (ok, fail) => errorHandlers.push(fail) - 1,
				eject: (id) => { errorHandlers[id] = null },
			},
		}
		const publicRoot = mountRoot(makeManifest({ public: true }), 'Status')
		const handler = handlers.find(Boolean)

		expect(handler({ headers: {} }).headers.Authorization).toBe('Bearer secret-token')
		expect(handler({ url: '/apps/x/api/public/status', headers: {} }).headers.Authorization).toBe('Bearer secret-token')
		expect(handler({ url: window.location.origin + '/apps/x/api', headers: {} }).headers.Authorization).toBe('Bearer secret-token')
		// Never to another host, however the url is written.
		expect(handler({ url: 'https://elsewhere.example/api', headers: {} }).headers.Authorization).toBeUndefined()
		expect(handler({ url: '//elsewhere.example/api', headers: {} }).headers.Authorization).toBeUndefined()
		expect(handler({ url: '/api', baseURL: 'https://elsewhere.example', headers: {} }).headers.Authorization).toBeUndefined()

		const failed = { config: { headers: { Authorization: 'Bearer secret-token' } }, response: { status: 401 } }
		await expect(errorHandlers.find(Boolean)(failed)).rejects.toBe(failed)
		expect(JSON.stringify(failed)).not.toContain('secret-token')

		publicRoot.unmount()
		expect(handlers.filter(Boolean)).toHaveLength(0)
		expect(errorHandlers.filter(Boolean)).toHaveLength(0)
		expect(handler({ headers: {} }).headers.Authorization).toBeUndefined()
		delete axios.interceptors
	})
})
