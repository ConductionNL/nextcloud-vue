/**
 * A page's `redirectByState` is accepted when it names pages of the manifest and
 * reported when it names a page that does not exist (page-redirect-by-state).
 *
 * @spec openspec/changes/page-redirect-by-state/specs/page-redirect-by-state/spec.md
 */

import { validateManifest } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL
	= 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * A v2 manifest with a landing page carrying the given redirect.
 *
 * @param {object} redirectByState The landing page's redirect.
 * @return {object} The manifest.
 */
function manifestWith(redirectByState) {
	return {
		$schema: V2_SCHEMA_URL,
		version: '2.7.0',
		menu: [{ id: 'home', label: 'Home', route: 'home', order: 10 }],
		pages: [
			{ id: 'home', route: '/', type: 'custom', title: 'Home', component: 'Home', _note: 'A landing page that only redirects.', redirectByState },
			{ id: 'teaching', route: '/teaching', type: 'custom', title: 'Teaching', component: 'Teaching', _note: 'Teaching dashboard.' },
			{ id: 'learning', route: '/learning', type: 'custom', title: 'Learning', component: 'Learning', _note: 'Learning dashboard.' },
		],
	}
}

describe('pages[].redirectByState', () => {
	it('accepts a mapping onto pages of the manifest', () => {
		const result = validateManifest(manifestWith({
			state: { app: 'learniq', key: 'role' },
			routes: { teacher: 'teaching', learner: 'learning' },
			default: 'learning',
		}))

		expect(result.errors).toEqual([])
	})

	it('reports a routes value that is not a page of the manifest', () => {
		const result = validateManifest(manifestWith({
			state: { app: 'learniq', key: 'role' },
			routes: { teacher: 'nowhere' },
		}))

		expect(result.valid).toBe(false)
		expect(result.errors.join('\n')).toContain('names page "nowhere", which does not exist')
	})

	it('reports a default that is not a page of the manifest', () => {
		const result = validateManifest(manifestWith({
			state: { app: 'learniq', key: 'role' },
			routes: { teacher: 'teaching' },
			default: 'missing',
		}))

		expect(result.valid).toBe(false)
		expect(result.errors.join('\n')).toContain('names page "missing", which does not exist')
	})

	it('reports a redirect that names the page itself', () => {
		const result = validateManifest(manifestWith({
			state: { app: 'learniq', key: 'role' },
			routes: { teacher: 'home' },
		}))

		expect(result.valid).toBe(false)
		expect(result.errors.join('\n')).toContain('names the page itself')
	})
})
