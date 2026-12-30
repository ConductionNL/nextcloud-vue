/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A manifest app boots and renders at a public origin with NO Nextcloud
 * globals: `OC`, `OCA`, `OCP` and the `requesttoken` element are deleted
 * before booting. The page types are the ones the portal serves (coordinator
 * decision 6 Dec 2026 09:53Z: index and detail, read-only).
 *
 * The positive control runs FIRST: the same manifest booted as a Nextcloud
 * app in this environment must fail, so a green public boot cannot be
 * explained by the environment quietly supplying the globals. Every read of
 * a deleted global is trapped and reported by the component that made it.
 *
 * @spec openspec/specs/public-manifest-runtime/spec.md#requirement-a-manifest-must-render-with-no-nextcloud-globals-present
 */
const { flushPromises } = require('@vue/test-utils')
const { h } = require('vue')
const { createMemoryHistory, createRouter, RouterView } = require('vue-router')
const { defaultPageTypes } = require('../../src/components/CnPageRenderer/pageTypes.js')
const { configureCnFetch } = require('../../src/utils/cnFetch.js')
const { mountCnApp } = require('../../src/utils/mountCnApp.js')

const GLOBALS = ['OC', 'OCA', 'OCP']
const BASE = 'https://portal.example/api'
const CREDENTIAL = 'portal-session-7f3a'

const MANIFEST = {
	version: '2.0.0',
	pages: [
		{ id: 'Cases', route: '/', type: 'index', title: 'Cases', config: { register: 'portal', schema: 'case', columns: ['title'] } },
		{ id: 'Case', route: '/cases/:id', type: 'detail', title: 'Case', config: { register: 'portal', schema: 'case' } },
	],
}

const CASE = { id: 'c1', title: 'Mijn zaak', '@self': { id: 'c1', register: 'portal', schema: 'case' } }

/**
 * What the portal's API answers: the case schema, the case list, the case,
 * and an empty list for anything else the pages ask for.
 *
 * @param {string} url The requested URL.
 * @return {object} The JSON body.
 */
function answer(url) {
	const path = url.replace(BASE, '').split('?')[0]
	if (path.endsWith('/api/schemas/case')) {
		return { id: 'case', slug: 'case', title: 'Case', properties: { title: { type: 'string', title: 'Title' } } }
	}
	if (path.endsWith('/api/objects/portal/case')) {
		return { results: [CASE], total: 1, page: 1, pages: 1 }
	}
	if (path.endsWith('/api/objects/portal/case/c1')) {
		return CASE
	}
	return { results: [], total: 0 }
}

let reads = []
let requests = []
const saved = {}

/**
 * The components named in the stacks of the trapped global reads.
 *
 * @return {string[]} Component names, e.g. `['CnRelatedObjectsWidget']`; `'<library>'` for a read outside a component.
 */
function readersOfGlobals() {
	return [...new Set(reads.map(({ name, stack }) => {
		const match = stack.match(/components\/(Cn\w+)\//)
		return `${match ? match[1] : '<library>'} reads ${name}`
	}))]
}

/**
 * Boot the manifest and wait until the requests it sends have settled.
 *
 * @param {object} extra Boot options.
 * @return {Promise<{app: object, router: object}>} The app and its router.
 */
async function boot(extra) {
	const el = document.getElementById('portal')
	const result = mountCnApp(el, {
		appId: 'portaliq',
		manifest: MANIFEST,
		vueRouter: { createRouter, createWebHistory: () => createMemoryHistory() },
		rootComponent: { render: () => h(RouterView) },
		...extra,
	})
	await result.router.isReady()
	await settle()
	return result
}

/** Let async page components load and their requests answer. */
async function settle() {
	for (let i = 0; i < 12; i++) {
		await flushPromises()
	}
}

describe('a manifest app at a public origin, with no Nextcloud globals', () => {
	beforeAll(() => {
		for (const name of GLOBALS) {
			saved[name] = Object.getOwnPropertyDescriptor(window, name)
			delete window[name]
			Object.defineProperty(window, name, {
				configurable: true,
				get() {
					reads.push({ name, stack: new Error().stack || '' })
					return undefined
				},
			})
		}
	})

	afterAll(() => {
		for (const name of GLOBALS) {
			delete window[name]
			if (saved[name]) {
				Object.defineProperty(window, name, saved[name])
			}
		}
		configureCnFetch()
	})

	beforeEach(() => {
		document.head.innerHTML = ''
		document.body.innerHTML = '<main id="portal"></main>'
		reads = []
		requests = []
		global.fetch = jest.fn(async (url, init = {}) => {
			requests.push({ url: String(url), headers: { ...(init.headers || {}) } })
			const body = JSON.stringify(answer(String(url)))
			return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => JSON.parse(body), text: async () => body }
		})
		configureCnFetch()
	})

	it('control: the environment has no Nextcloud, so the same manifest booted as a Nextcloud app fails', () => {
		expect(document.querySelector('[data-requesttoken]')).toBeNull()
		expect(window.OC).toBeUndefined()
		expect(() => mountCnApp(document.getElementById('portal'), {
			appId: 'portaliq',
			manifest: MANIFEST,
			vueRouter: { createRouter, createWebHistory: () => createMemoryHistory() },
			rootComponent: { render: () => h(RouterView) },
		})).toThrow('host "nextcloud" needs the Nextcloud page globals (OC)')
		expect(document.getElementById('portal').innerHTML).toBe('')
	})

	it('renders the index page and the detail page over the public transport, reading no Nextcloud global', async () => {
		const { app, router } = await boot({ host: 'public', baseUrl: BASE, credential: CREDENTIAL })
		const el = document.getElementById('portal')

		expect(el.querySelector('[data-page-id="Cases"] .cn-index-page')).not.toBeNull()
		expect(el.textContent).toContain('Mijn zaak')

		await router.push('/cases/c1')
		await settle()
		expect(el.querySelector('[data-page-id="Case"] .cn-detail-page')).not.toBeNull()
		expect(el.textContent).toContain('Mijn zaak')

		expect(readersOfGlobals()).toEqual([])
		expect(requests.length).toBeGreaterThan(0)
		for (const { url, headers } of requests) {
			expect(url.startsWith(`${BASE}/`)).toBe(true)
			expect(url).not.toContain(CREDENTIAL)
			expect(headers.Authorization).toBe(`Bearer ${CREDENTIAL}`)
			expect(headers.requesttoken).toBeUndefined()
		}
		app.unmount()
	})

	it('names the component when a page reaches for a Nextcloud global', async () => {
		const CnGlobalReader = require('../fixtures/components/CnGlobalReader/CnGlobalReader.js').default
		const { app } = await boot({
			host: 'public',
			baseUrl: BASE,
			credential: CREDENTIAL,
			manifest: { version: '2.0.0', pages: [{ id: 'Reader', route: '/', type: 'reader', title: 'Reader' }] },
			pageTypes: { ...defaultPageTypes, reader: CnGlobalReader },
		})
		expect(document.querySelector('.cn-global-reader')).not.toBeNull()
		expect(readersOfGlobals()).toEqual(['CnGlobalReader reads OC'])
		app.unmount()
	})
})
