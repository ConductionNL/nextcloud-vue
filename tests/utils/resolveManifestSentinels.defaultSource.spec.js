/**
 * The default resolution source of resolveManifestSentinels: initial state
 * first, the runtime `/api/configs/{key}` fetch only for a key with no slot.
 */

const mockSlots = {}
jest.mock('@nextcloud/initial-state', () => ({
	loadState: (appId, key, fallback) => {
		const id = `${appId}::${key}`
		if (!(id in mockSlots)) {
			if (fallback !== undefined) {
				return fallback
			}
			throw new Error(`Could not find initial state ${key} of ${appId}`)
		}
		return mockSlots[id]
	},
}))

const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...args) => mockGet(...args) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => `/index.php${path}` }))

const { resolveManifestSentinels, clearResolveCache } = require('../../src/utils/resolveManifestSentinels.js')

/**
 * A manifest whose one page pre-selects `@resolve:<key>`.
 *
 * @param {string} key The app config key.
 * @return {object} The manifest.
 */
function manifestResolving(key) {
	return {
		version: '1.0.0',
		menu: [{ id: 'home', label: 'app.home' }],
		pages: [{ id: 'home', route: '/', type: 'custom', config: { caseType: `@resolve:${key}` } }],
	}
}

describe('resolveManifestSentinels default source', () => {
	let warn

	beforeEach(() => {
		clearResolveCache()
		mockGet.mockReset()
		for (const id of Object.keys(mockSlots)) {
			delete mockSlots[id]
		}
		warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
	})

	afterEach(() => {
		warn.mockRestore()
	})

	it('takes a provisioned value without a fetch', async () => {
		mockSlots['myapp::default_case_type'] = 'abc'
		const { manifest } = await resolveManifestSentinels(manifestResolving('default_case_type'), 'myapp')
		expect(manifest.pages[0].config.caseType).toBe('abc')
		expect(mockGet).not.toHaveBeenCalled()
	})

	it.each([[''], [null]])('reads a provisioned empty slot (%p) as unset and does not fetch', async (empty) => {
		mockSlots['myapp::default_case_type'] = empty
		const { manifest, unresolved } = await resolveManifestSentinels(manifestResolving('default_case_type'), 'myapp')
		expect(manifest.pages[0].config.caseType).toBeNull()
		expect(unresolved).toEqual(['default_case_type'])
		expect(mockGet).not.toHaveBeenCalled()
	})

	it('fetches /api/configs/{key} for a key with no slot', async () => {
		mockGet.mockResolvedValue({ status: 200, data: { value: 'xyz' } })
		const { manifest } = await resolveManifestSentinels(manifestResolving('theme_register'), 'myapp')
		expect(mockGet).toHaveBeenCalledTimes(1)
		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/myapp/api/configs/theme_register')
		expect(manifest.pages[0].config.caseType).toBe('xyz')
	})
})
