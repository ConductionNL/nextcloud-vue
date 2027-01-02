/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A page with `redirectByState` sends the reader to the page their initial-state
 * value maps to, falls back to `default`, and otherwise lets the page render.
 *
 * @spec openspec/changes/page-redirect-by-state/specs/page-redirect-by-state/spec.md
 */

import { loadState } from '@nextcloud/initial-state'
import { buildManifestRoutes } from '../../src/utils/buildManifestRoutes.js'

jest.mock('@nextcloud/initial-state', () => ({ loadState: jest.fn() }))

const REDIRECT = {
	state: { app: 'learniq', key: 'role' },
	routes: { teacher: 'teaching-dashboard', learner: 'learner-dashboard' },
}

/**
 * The guard of the landing page, built from a manifest with the given redirect.
 *
 * @param {object} redirect The `redirectByState` of the landing page.
 * @return {function} The route's `beforeEnter`.
 */
function guardFor(redirect) {
	const records = buildManifestRoutes({
		pages: [
			{ id: 'dashboard', route: '/', type: 'custom', title: 'Dashboard', redirectByState: redirect },
			{ id: 'teaching-dashboard', route: '/teaching', type: 'dashboard', title: 'Teaching' },
			{ id: 'learner-dashboard', route: '/learning', type: 'dashboard', title: 'Learning' },
		],
	})
	return records.find((record) => record.name === 'dashboard').beforeEnter
}

describe('buildManifestRoutes redirectByState', () => {
	beforeEach(() => loadState.mockReset())

	it('replaces the route with the mapped page', () => {
		loadState.mockReturnValue('teacher')

		expect(guardFor(REDIRECT)()).toEqual({ name: 'teaching-dashboard', replace: true })
		expect(loadState).toHaveBeenCalledWith('learniq', 'role', null)
	})

	it('uses the default for a value with no mapping', () => {
		loadState.mockReturnValue('visitor')

		expect(guardFor({ ...REDIRECT, default: 'learner-dashboard' })()).toEqual({ name: 'learner-dashboard', replace: true })
	})

	it('lets the page render when nothing maps and there is no default', () => {
		loadState.mockReturnValue('visitor')

		expect(guardFor(REDIRECT)()).toBe(true)
	})

	it('lets the page render when the state is missing', () => {
		loadState.mockImplementation(() => {
			throw new Error('no state')
		})

		expect(guardFor(REDIRECT)()).toBe(true)
	})

	it('gives a page without redirectByState no guard', () => {
		const [record] = buildManifestRoutes({ pages: [{ id: 'a', route: '/a', type: 'index', title: 'A' }] })

		expect(record.beforeEnter).toBeUndefined()
	})
})
