/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * useUserPreferences reads from the preferences the page carries: a list's
 * column layout (and every other preference) is in the page, so opening the
 * page asks no preferences endpoint.
 *
 * @spec openspec/changes/user-preferences-from-initial-state/specs/user-preferences/spec.md#requirement-a-page-may-carry-the-readers-preferences
 */

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), put: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: jest.fn((path) => path),
}))
jest.mock('@nextcloud/initial-state', () => ({
	__esModule: true,
	loadState: jest.fn(),
}))

import { loadState } from '@nextcloud/initial-state'
import {
	carriedUserPreference,
	readUserPreference,
	resetCarriedUserPreferences,
	storedPreferenceKey,
	USER_PREFERENCES_STATE_KEY,
	useUserPreferences,
	writeUserPreference,
} from '../../src/composables/useUserPreferences.js'

/**
 * A localStorage-shaped store that starts empty.
 *
 * @return {object} The store.
 */
function memoryStorage() {
	const map = new Map()
	return {
		getItem: (k) => (map.has(k) ? map.get(k) : null),
		setItem: (k, v) => map.set(k, v),
		removeItem: (k) => map.delete(k),
	}
}

/**
 * Let the page carry the given state for every app.
 *
 * @param {object|null} state The `user_preferences` value.
 * @return {void}
 */
function carry(state) {
	loadState.mockImplementation((app, key, fallback) => (key === USER_PREFERENCES_STATE_KEY && state !== undefined ? state : fallback))
}

describe('useUserPreferences — preferences carried by the page', () => {
	let http
	beforeEach(() => {
		resetCarriedUserPreferences()
		loadState.mockReset()
		http = { get: jest.fn(), put: jest.fn().mockResolvedValue({}) }
	})

	it('stores keys the way the preferences endpoint does', () => {
		expect(storedPreferenceKey('columns.registers')).toBe('columnsregisters')
		expect(storedPreferenceKey('cn_landing_page')).toBe('cnlandingpage')
		expect(storedPreferenceKey('Walkthrough-Seen')).toBe('walkthrough-seen')
		expect(storedPreferenceKey('x'.repeat(80))).toHaveLength(64)
		expect(storedPreferenceKey('...')).toBe('')
	})

	it('answers a carried preference without a request', async () => {
		carry({ values: { columnsregisters: '{"columns":["title","slug"],"pinned":1}' } })
		const value = await readUserPreference('openregister', 'columns.registers', null, { http, storage: memoryStorage() })
		expect(value).toEqual({ columns: ['title', 'slug'], pinned: 1 })
		expect(http.get).not.toHaveBeenCalled()
	})

	it('answers a preference the reader never set as unset, without a request', async () => {
		carry({ values: {} })
		const value = await readUserPreference('openregister', 'columns.schemas', 'fallback', { http, storage: memoryStorage() })
		expect(value).toBe('fallback')
		expect(http.get).not.toHaveBeenCalled()
	})

	it('keeps the browser mirror as the answer for an unset carried preference, as for the endpoint', async () => {
		carry({ values: {} })
		const storage = memoryStorage()
		storage.setItem('cn-preference:openregister:cn_date_display', JSON.stringify('relative'))
		expect(await readUserPreference('openregister', 'cn_date_display', null, { http, storage })).toBe('relative')
		expect(http.get).not.toHaveBeenCalled()
	})

	it('asks the endpoint when the page carries nothing', async () => {
		carry(null)
		http.get.mockResolvedValue({ data: { value: '"absolute"' } })
		expect(await readUserPreference('openregister', 'cn_date_display', null, { http, storage: memoryStorage() })).toBe('absolute')
		expect(http.get).toHaveBeenCalledWith('/apps/openregister/api/preferences/cn_date_display')
	})

	it('asks the endpoint when the carried state is not the expected shape', async () => {
		carry({ columnsregisters: 'x' })
		http.get.mockResolvedValue({ data: { value: null } })
		await readUserPreference('openregister', 'columns.registers', null, { http, storage: memoryStorage() })
		expect(http.get).toHaveBeenCalledTimes(1)
		expect(carriedUserPreference('openregister', 'columns.registers')).toBeNull()
	})

	it('reads the initial state once per app', async () => {
		carry({ values: {} })
		await readUserPreference('openregister', 'a', null, { http, storage: memoryStorage() })
		await readUserPreference('openregister', 'b', null, { http, storage: memoryStorage() })
		expect(loadState).toHaveBeenCalledTimes(1)
	})

	it('reads back on the same page what was written', async () => {
		carry({ values: {} })
		await writeUserPreference('openregister', 'columns.registers', { columns: ['title'], pinned: 0 }, { http, storage: memoryStorage() })
		expect(http.put).toHaveBeenCalledWith('/apps/openregister/api/preferences/columns.registers', { value: '{"columns":["title"],"pinned":0}' })
		const value = await readUserPreference('openregister', 'columns.registers', null, { http, storage: memoryStorage() })
		expect(value).toEqual({ columns: ['title'], pinned: 0 })
		expect(http.get).not.toHaveBeenCalled()
	})

	it('serves the composable read from the carried values', async () => {
		carry({ values: { cnlandingpage: '"Cases"' } })
		const prefs = useUserPreferences('dossiq', { http, storage: memoryStorage() })
		expect(await prefs.read('cn_landing_page', 'Dashboard')).toBe('Cases')
		expect(http.get).not.toHaveBeenCalled()
	})

	it('keeps each app to its own carried values', async () => {
		loadState.mockImplementation((app, key, fallback) => (app === 'dossiq' && key === USER_PREFERENCES_STATE_KEY ? { values: {} } : fallback))
		http.get.mockResolvedValue({ data: { value: null } })
		await readUserPreference('dossiq', 'k', null, { http, storage: memoryStorage() })
		await readUserPreference('pipelinq', 'k', null, { http, storage: memoryStorage() })
		expect(http.get).toHaveBeenCalledTimes(1)
		expect(http.get).toHaveBeenCalledWith('/apps/pipelinq/api/preferences/k')
	})
})
