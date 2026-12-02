/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * syncManifestRoutes: keep a running router in step with a manifest that
 * changes after the router was built.
 *
 * An app builds its router from the bundled manifest, but the manifest it
 * renders can grow afterwards: an administrator's saved page edits (a buildiq
 * delta) can add a page. Without a route that page is unreachable, and a deep
 * link to it falls through to the catch-all. `syncManifestRoutes()` adds the
 * records of pages the router does not have yet, and
 * `holdUnmatchedNavigation()` lets a navigation the router cannot match yet
 * wait until the late pages are in, so a hard load of such a page lands on it.
 *
 * @spec openspec/changes/manifest-routes-follow-the-manifest/specs/manifest-routes/spec.md
 * @module utils/syncManifestRoutes
 */

import { buildManifestRoutes } from './buildManifestRoutes.js'

/**
 * Whether a route record is a catch-all (a path that matches anything).
 *
 * @param {object} record A matched route record.
 * @return {boolean} True for `/:pathMatch(.*)*` and its kin.
 */
function isCatchAll(record) {
	return typeof record?.path === 'string' && record.path.includes('(.*)')
}

/**
 * Whether a resolved location matched no page of its own: nothing at all,
 * or only a catch-all.
 *
 * @param {object|null|undefined} location A resolved route location.
 * @return {boolean} True when only a catch-all (or nothing) matched.
 */
function isUnmatched(location) {
	const matched = Array.isArray(location?.matched) ? location.matched : []
	return matched.length === 0 || isCatchAll(matched[matched.length - 1])
}

/**
 * Add the route records of manifest pages the router does not have yet.
 *
 * Records are built by `buildManifestRoutes()` with the same options the app
 * built its router with, so a late page gets the same component, props and
 * `decorate` hook (a permission `meta`, for instance) as a bundled one. A
 * record whose name the router already knows is left alone, so calling this
 * again with the same manifest changes nothing. Routes of pages that left the
 * manifest are kept: the router may be on one of them.
 *
 * @param {object} router A vue-router 4 router (`hasRoute` and `addRoute`).
 * @param {object} manifest The manifest as it is now (only `pages[]` is read).
 * @param {object} [options] The options `buildManifestRoutes()` takes.
 * @return {Array<string>} The names of the records added.
 *
 * @spec openspec/changes/manifest-routes-follow-the-manifest/specs/manifest-routes/spec.md#requirement-a-page-added-to-the-manifest-after-boot-gets-a-route
 */
export function syncManifestRoutes(router, manifest, options = {}) {
	if (!router || typeof router.hasRoute !== 'function' || typeof router.addRoute !== 'function') {
		return []
	}
	const added = []
	for (const record of buildManifestRoutes(manifest, options)) {
		if (!record.name || router.hasRoute(record.name)) {
			continue
		}
		router.addRoute(record)
		added.push(record.name)
	}
	return added
}

/**
 * Hold a navigation the router cannot match until `ready` settles, then try
 * it again.
 *
 * Installs a `beforeEach` guard. A navigation that matched only the
 * catch-all (directly, or through its redirect) waits for `ready`; then, when
 * the address it asked for resolves to a page of its own, the guard sends the
 * navigation there, otherwise it lets the catch-all stand. The guard stays,
 * so an address that gains a page later (an edit saved in this session) opens
 * it too; a navigation that matches a page is never held. A rejected `ready`
 * counts as settled.
 *
 * A held address is sent to its page ONCE per navigation. Another guard may
 * turn that second pass away (an app's permission guard sends a reader who
 * may not open the page to the dashboard); the navigation that results still
 * carries the unmatched location it started from, and sending it to the page
 * again would loop for ever. So the guard remembers the address it sent and,
 * when the same held address comes back, lets the navigation stand.
 *
 * @param {object} router A vue-router 4 router.
 * @param {Promise<unknown>} ready Settles once the late pages have routes.
 * @return {function(): void} Removes the guard.
 *
 * @spec openspec/changes/manifest-routes-follow-the-manifest/specs/manifest-routes/spec.md#requirement-a-deep-link-to-a-late-page-waits-for-it
 * @spec openspec/changes/held-navigation-retries-once/specs/manifest-routes/spec.md#requirement-a-held-navigation-is-sent-to-its-late-page-once
 */
export function holdUnmatchedNavigation(router, ready) {
	if (!router || typeof router.beforeEach !== 'function') {
		return () => {}
	}
	const done = Promise.resolve(ready).catch(() => null)
	// The held addresses already sent to their page, until that pass ends.
	const sent = new Set()
	const remove = router.beforeEach(async (to) => {
		const asked = to.redirectedFrom || to
		// The second pass of a held navigation arrives at the address it
		// asked for, still carrying the unmatched location it came from.
		// The address stays remembered: a guard that runs after this one may
		// still turn this pass away, and the navigation that brings back must
		// not be sent here again.
		if (to.redirectedFrom && to.redirectedFrom.fullPath === to.fullPath) {
			return true
		}
		if (!isUnmatched(asked)) {
			return true
		}
		// Sent once already and turned away by another guard: obey it.
		if (sent.has(asked.fullPath)) {
			sent.delete(asked.fullPath)
			return true
		}
		await done
		const again = router.resolve(asked.fullPath)
		if (isUnmatched(again)) {
			return true
		}
		sent.add(asked.fullPath)
		return asked.fullPath
	})
	return typeof remove === 'function' ? remove : () => {}
}
