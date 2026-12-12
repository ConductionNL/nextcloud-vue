/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * mountCnApp's host mode: `'nextcloud'` (default) boots as before, `'public'`
 * boots at a public origin (its own element, its own router base, cnFetch on
 * a bearer credential), and anything else is refused.
 *
 * @spec openspec/specs/public-manifest-runtime/spec.md#requirement-mountcnapp-must-accept-a-host-mode-and-default-to-nextcloud
 */
const mockGenerateUrl = jest.fn((p) => `/index.php${p}`)
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (...a) => mockGenerateUrl(...a) }))
jest.mock('../../src/l10n/index.js', () => ({ __esModule: true, registerTranslations: jest.fn() }))
jest.mock('../../src/components/CnIcon/CnIcon.vue', () => ({ __esModule: true, default: { name: 'CnIcon', render: () => null }, registerIcons: jest.fn() }))

const { h } = require('vue')
const { createMemoryHistory, createRouter } = require('vue-router')
const { cnFetch, configureCnFetch } = require('../../src/utils/cnFetch.js')
const { mountCnApp } = require('../../src/utils/mountCnApp.js')

const MANIFEST = { pages: [{ id: 'Dashboard', route: '/' }, { id: 'Character', route: '/characters/:id' }] }
const ROOT = { name: 'Root', props: ['manifest', 'registry', 'pageTypes', 'appId'], render: () => h('p', { class: 'root' }, 'booted') }

/**
 * What a boot leaves behind that a reader or the server can observe: the
 * router base, the routes, the markup in the mount element and the shape of
 * the first request the app sends.
 *
 * @param {object} extra Options added to the boot.
 * @return {Promise<object>} The observed boot.
 */
async function observeBoot(extra = {}) {
	const createWebHistory = jest.fn(() => createMemoryHistory())
	global.fetch = jest.fn(async () => ({ ok: true, status: 200, text: async () => '{}' }))
	const { app, router } = mountCnApp('#content', { appId: 'larpinq', manifest: MANIFEST, vueRouter: { createRouter, createWebHistory }, rootComponent: ROOT, ...extra })
	await cnFetch('/apps/larpinq/api/characters')
	const [url, init] = global.fetch.mock.calls[0]
	const seen = {
		base: createWebHistory.mock.calls[0][0],
		routes: router.getRoutes().map((r) => r.path).sort(),
		html: document.querySelector('#content').innerHTML,
		url,
		headers: init.headers,
	}
	app.unmount()
	return seen
}

describe('mountCnApp host mode', () => {
	beforeEach(() => {
		document.body.innerHTML = '<div id="content"></div>'
		mockGenerateUrl.mockClear()
		configureCnFetch()
	})

	afterAll(() => configureCnFetch())

	it('boots without a host exactly as the boot recorded before the host option existed', async () => {
		// Recorded on development d1dc0577 (before this change) with the same manifest and root.
		const recorded = {
			base: '/index.php/apps/larpinq',
			routes: ['/', '/:pathMatch(.*)*', '/characters/:id'],
			html: '<p class="root">booted</p>',
			url: '/index.php/apps/larpinq/api/characters',
		}
		const seen = await observeBoot()
		expect({ base: seen.base, routes: seen.routes, html: seen.html, url: seen.url }).toEqual(recorded)
		expect(seen.headers.requesttoken).toBe('test-token-12345')
		expect(seen.headers.Authorization).toBeUndefined()
		// Naming the default changes nothing.
		expect(await observeBoot({ host: 'nextcloud' })).toEqual(seen)
	})

	it('boots a public host into the element it was given, on its own router base and a bearer transport', async () => {
		document.body.innerHTML = '<main id="portal"></main>'
		const el = document.getElementById('portal')
		const lookups = jest.spyOn(document, 'querySelector')
		const createWebHistory = jest.fn(() => createMemoryHistory())
		global.fetch = jest.fn(async () => ({ ok: true, status: 200, text: async () => '{}' }))

		const { app } = mountCnApp(el, {
			appId: 'portaliq',
			manifest: MANIFEST,
			vueRouter: { createRouter, createWebHistory },
			rootComponent: ROOT,
			host: 'public',
			baseUrl: 'https://portal.example/api/',
			credential: 'sesame-token',
			routerBase: '/mijn',
		})

		expect(el.innerHTML).toBe('<p class="root">booted</p>')
		expect(lookups.mock.calls.flat()).not.toContain('#app-content')
		expect(createWebHistory).toHaveBeenCalledWith('/mijn')
		expect(mockGenerateUrl).not.toHaveBeenCalled()

		await cnFetch('/zaken')
		const [url, init] = global.fetch.mock.calls[0]
		expect(url).toBe('https://portal.example/api/zaken')
		expect(init.headers.Authorization).toBe('Bearer sesame-token')
		expect(init.headers.requesttoken).toBeUndefined()
		expect(url).not.toContain('sesame-token')
		lookups.mockRestore()
		app.unmount()
	})

	it('refuses an unknown host by name, before anything is built or mounted', () => {
		const createWebHistory = jest.fn(() => createMemoryHistory())
		expect(() => mountCnApp('#content', { appId: 'portaliq', manifest: MANIFEST, vueRouter: { createRouter, createWebHistory }, rootComponent: ROOT, host: 'portal' }))
			.toThrow('mountCnApp: unknown host "portal". Accepted values: nextcloud, public.')
		expect(createWebHistory).not.toHaveBeenCalled()
		expect(document.querySelector('#content').innerHTML).toBe('')
	})

	it('refuses a public boot without an element to mount into', () => {
		const opts = { appId: 'portaliq', manifest: MANIFEST, vueRouter: { createRouter, createWebHistory: () => createMemoryHistory() }, rootComponent: ROOT, host: 'public' }
		expect(() => mountCnApp(null, opts)).toThrow('needs the element to mount into')
		expect(() => mountCnApp('', opts)).toThrow('needs the element to mount into')
	})

	it('refuses a Nextcloud boot on a page without the Nextcloud globals', () => {
		const saved = window.OC
		delete window.OC
		try {
			expect(() => mountCnApp('#content', { appId: 'larpinq', manifest: MANIFEST, vueRouter: { createRouter, createWebHistory: () => createMemoryHistory() }, rootComponent: ROOT }))
				.toThrow('host "nextcloud" needs the Nextcloud page globals (OC)')
		} finally {
			window.OC = saved
		}
	})
})
