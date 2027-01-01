/**
 * The page keys `public`, `chrome` and `guard` (public-and-chromeless-pages):
 * the v1 and v2 manifests accept them with the right shape and refuse any other.
 *
 * @spec openspec/changes/public-and-chromeless-pages/specs/app-manifest/spec.md
 */

import { validateManifest } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * A manifest with one page carrying the given keys.
 *
 * @param {object} extraPage Extra page keys.
 * @param {boolean} v2 Whether to build a v2 manifest.
 * @return {object} The manifest.
 */
function manifestWith(extraPage, v2 = true) {
	return {
		...(v2 ? { $schema: V2_SCHEMA_URL } : {}),
		version: '1.0.0',
		menu: [{ id: 'Status', label: 'Status', route: 'Status', order: 10 }],
		pages: [
			{
				id: 'Status',
				route: '/public/status/:token',
				type: 'custom',
				component: 'CnStatusPage',
				title: 'Status',
				...extraPage,
			},
		],
	}
}

describe.each([true, false])('validateManifest public and chromeless pages (v2: %s)', (v2) => {
	it('accepts a public, chromeless, guarded page', () => {
		const result = validateManifest(manifestWith({ public: true, chrome: 'none', guard: true }, v2))

		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('accepts chrome: "app"', () => {
		expect(validateManifest(manifestWith({ chrome: 'app' }, v2)).valid).toBe(true)
	})

	it.each([
		[{ public: 'yes' }, 'public'],
		[{ chrome: 'kiosk' }, 'chrome'],
		[{ guard: 1 }, 'guard'],
	])('refuses %p', (extra, key) => {
		const result = validateManifest(manifestWith(extra, v2))

		expect(result.valid).toBe(false)
		expect(result.errors.join('\n')).toContain(key)
	})
})
