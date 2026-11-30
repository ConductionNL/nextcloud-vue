/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * syncManifestRoutes and holdUnmatchedNavigation, against a real router: a
 * page that arrives after boot gets a route, and a hard load of it waits for
 * that route instead of landing on the catch-all.
 *
 * @spec openspec/changes/manifest-routes-follow-the-manifest/specs/manifest-routes/spec.md
 */

import { createMemoryHistory, createRouter } from 'vue-router'
import { holdUnmatchedNavigation, syncManifestRoutes } from '../../src/utils/syncManifestRoutes.js'

const Renderer = { name: 'CnPageRenderer', render: () => null }
const HOME = { id: 'Dashboard', route: '/', type: 'dashboard' }
const CASES = { id: 'Cases', route: '/cases', type: 'index', splitView: { enabled: true } }
const LATE = { id: 'CompanyQueue', route: '/company-queue', type: 'index' }

/**
 * A router built from some pages, with the catch-all an app adds.
 *
 * @param {Array<object>} pages The bundled pages.
 * @return {object} The router.
 */
function routerOf(pages) {
	return createRouter({
		history: createMemoryHistory(),
		routes: [
			...pages.map((page) => ({ name: page.id, path: page.route, component: Renderer })),
			{ path: '/:pathMatch(.*)*', redirect: '/' },
		],
	})
}

describe('syncManifestRoutes', () => {
	it('adds the pages the router does not have, and only those', () => {
		const router = routerOf([HOME])
		const added = syncManifestRoutes(router, { pages: [HOME, LATE] }, { component: Renderer })

		expect(added).toEqual(['CompanyQueue'])
		expect(router.resolve('/company-queue').name).toBe('CompanyQueue')
	})

	it('adds a late page\'s split record too, and nothing on a second call', () => {
		const router = routerOf([HOME])
		expect(syncManifestRoutes(router, { pages: [HOME, CASES] }, { component: Renderer }))
			.toEqual(['Cases', 'Cases__split'])
		expect(syncManifestRoutes(router, { pages: [HOME, CASES] }, { component: Renderer })).toEqual([])
	})

	it('passes the decorate hook through, so a late page carries the same meta', () => {
		const router = routerOf([HOME])
		syncManifestRoutes(router, { pages: [{ ...LATE, permission: 'admin' }] }, {
			component: Renderer,
			decorate: (page, record) => ({ ...record, meta: { ...record.meta, permission: page.permission || '' } }),
		})

		expect(router.resolve('/company-queue').meta.permission).toBe('admin')
	})

	it('does nothing without a router', () => {
		expect(syncManifestRoutes(null, { pages: [LATE] })).toEqual([])
	})
})

describe('holdUnmatchedNavigation', () => {
	it('lands a deep link on a page whose route arrives later', async () => {
		const router = routerOf([HOME])
		let land
		const ready = new Promise((resolve) => {
			land = resolve
		})
		holdUnmatchedNavigation(router, ready)

		const navigation = router.push('/company-queue')
		syncManifestRoutes(router, { pages: [HOME, LATE] }, { component: Renderer })
		land()
		await navigation

		expect(router.currentRoute.value.name).toBe('CompanyQueue')
	})

	it('holds the link while the edits are still loading', async () => {
		const router = routerOf([HOME])
		let land
		const loaded = new Promise((resolve) => {
			land = resolve
		})
		holdUnmatchedNavigation(router, loaded.then(() => syncManifestRoutes(router, { pages: [HOME, LATE] }, { component: Renderer })))

		const navigation = router.push('/company-queue')
		await new Promise((resolve) => setTimeout(resolve, 0))
		expect(router.currentRoute.value.name).not.toBe('Dashboard')
		land()
		await navigation

		expect(router.currentRoute.value.name).toBe('CompanyQueue')
	})

	it('lets the catch-all stand when the page never arrives', async () => {
		const router = routerOf([HOME])
		holdUnmatchedNavigation(router, Promise.resolve(null))

		await router.push('/nowhere')

		expect(router.currentRoute.value.path).toBe('/')
	})

	it('treats a failed load as settled', async () => {
		const router = routerOf([HOME])
		holdUnmatchedNavigation(router, Promise.reject(new Error('buildiq is down')))

		await router.push('/nowhere')

		expect(router.currentRoute.value.path).toBe('/')
	})

	it('does not hold a navigation that matches a page', async () => {
		const router = routerOf([HOME, CASES])
		holdUnmatchedNavigation(router, new Promise(() => {}))

		await router.push('/cases')

		expect(router.currentRoute.value.name).toBe('Cases')
	})
})
