/**
 * The default @resolve: lookup answers from the page's initial state, also
 * when the server carries the key empty, and asks the API only for a key the
 * page does not carry.
 *
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * @spec openspec/specs/manifest-resolve-sentinel/spec.md#requirement-getappconfigvalue-must-consult-initialstate-first-fall-back-to-a-runtime-fetch
 */

jest.mock('@nextcloud/initial-state', () => ({ loadState: jest.fn() }))
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => '/index.php' + path }))

const { loadState } = require('@nextcloud/initial-state')
const axios = require('@nextcloud/axios').default
const { resolveManifestSentinels, clearResolveCache } = require('../../src/utils/resolveManifestSentinels.js')

function manifest() {
	return {
		version: '1.0.0',
		menu: [],
		pages: [{ id: 'cases', route: '/cases', type: 'index', config: { caseType: { default: '@resolve:default_case_type' } } }],
	}
}

function carry(slots) {
	loadState.mockImplementation((app, key, fallback) => {
		if (Object.hasOwn(slots, key)) {
			return slots[key]
		}
		if (fallback !== undefined) {
			return fallback
		}
		throw new Error('Could not find initial state ' + key)
	})
}

beforeEach(() => {
	clearResolveCache()
	axios.get.mockReset()
	jest.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
	console.warn.mockRestore()
})

describe('@resolve: from the page', () => {
	it('takes a carried value without a request', async () => {
		carry({ default_case_type: 'uuid-1' })
		const { manifest: out } = await resolveManifestSentinels(manifest(), 'dossiq')
		expect(out.pages[0].config.caseType.default).toBe('uuid-1')
		expect(axios.get).not.toHaveBeenCalled()
	})

	it.each([[''], [null]])('reads a carried empty slot (%p) as unset, without a request', async (empty) => {
		carry({ default_case_type: empty })
		const { manifest: out, unresolved } = await resolveManifestSentinels(manifest(), 'dossiq')
		expect(out.pages[0].config.caseType.default).toBeNull()
		expect(unresolved).toContain('default_case_type')
		expect(axios.get).not.toHaveBeenCalled()
	})

	it('asks the API for a key the page does not carry', async () => {
		carry({})
		axios.get.mockResolvedValue({ status: 200, data: { value: 'uuid-2' } })
		const { manifest: out } = await resolveManifestSentinels(manifest(), 'dossiq')
		expect(axios.get).toHaveBeenCalledWith('/index.php/apps/dossiq/api/configs/default_case_type')
		expect(out.pages[0].config.caseType.default).toBe('uuid-2')
	})
})
