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

	// @spec openspec/changes/held-navigation-retries-once/specs/manifest-routes/spec.md#requirement-a-held-navigation-is-sent-to-its-late-page-once
	it('sends a held link to its late page once, so a guard that turns it away is obeyed', async () => {
		const router = routerOf([HOME])
		// Registered first, as an app's permission guard is: the late page is
		// admin-only and this reader is not an administrator.
		const refusals = []
		router.beforeEach((to) => {
			if (to.meta?.permission === 'admin') {
				refusals.push(to.fullPath)
				// A loop would never yield to a timer; stop it here so the test
				// fails on the count instead of hanging.
				return refusals.length > 20 ? false : { path: '/' }
			}
			return true
		})
		let land
		const ready = new Promise((resolve) => {
			land = resolve
		})
		holdUnmatchedNavigation(router, ready)

		// A hard load: the address is unmatched until the edits land.
		const navigation = router.push('/company-queue')
		syncManifestRoutes(router, { pages: [HOME, { ...LATE, permission: 'admin' }] }, {
			component: Renderer,
			decorate: (page, record) => ({ ...record, meta: { ...(record.meta || {}), permission: page.permission || '' } }),
		})
		land()
		await navigation

		expect(router.currentRoute.value.path).toBe('/')
		expect(refusals).toEqual(['/company-queue'])
	})

	it('obeys a guard registered after the hold, too', async () => {
		const router = routerOf([HOME])
		let land
		const ready = new Promise((resolve) => {
			land = resolve
		})
		holdUnmatchedNavigation(router, ready)
		let refusals = 0
		router.beforeEach((to) => {
			if (to.meta?.permission !== 'admin') {
				return true
			}
			refusals++
			return refusals > 20 ? false : { path: '/' }
		})

		const navigation = router.push('/company-queue')
		syncManifestRoutes(router, { pages: [HOME, { ...LATE, permission: 'admin' }] }, {
			component: Renderer,
			decorate: (page, record) => ({ ...record, meta: { ...(record.meta || {}), permission: page.permission || '' } }),
		})
		land()
		await navigation

		expect(router.currentRoute.value.path).toBe('/')
		expect(refusals).toBe(1)
	})

	it('still sends a later hard load of a once-refused address to its page', async () => {
		const router = routerOf([HOME])
		let allow = false
		let turnedAway = 0
		router.beforeEach((to) => {
			if (to.name !== 'CompanyQueue' || allow === true) {
				return true
			}
			turnedAway++
			return turnedAway > 20 ? false : { path: '/' }
		})
		let land
		const ready = new Promise((resolve) => {
			land = resolve
		})
		holdUnmatchedNavigation(router, ready)

		const first = router.push('/company-queue')
		syncManifestRoutes(router, { pages: [HOME, LATE] }, { component: Renderer })
		land()
		await first
		expect(router.currentRoute.value.path).toBe('/')
		expect(turnedAway).toBe(1)

		allow = true
		await router.push('/company-queue')
		expect(router.currentRoute.value.name).toBe('CompanyQueue')
	})

	it('does not hold a navigation that matches a page', async () => {
		const router = routerOf([HOME, CASES])
		holdUnmatchedNavigation(router, new Promise(() => {}))

		await router.push('/cases')

		expect(router.currentRoute.value.name).toBe('Cases')
	})
})
