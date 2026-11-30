/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The user's preferences a page carries as `user_preferences` initial state
 * answer the first read of each key without a GET.
 *
 * @spec openspec/changes/user-preferences-from-initial-state/specs/user-preferences/spec.md#requirement-a-page-may-carry-the-users-preferences
 */

import { readUserPreference, resetCarriedPreferences, takeCarriedPreference, writeUserPreference } from '@/composables/useUserPreferences.js'
import { readPreloadedWalkthroughPreferences } from '@/composables/useWalkthrough.js'

/**
 * Minimal in-memory `Storage` double.
 *
 * @return {object} A storage-shaped object.
 */
function makeStorage() {
	const store = new Map()
	return {
		getItem: (k) => (store.has(k) ? store.get(k) : null),
		setItem: (k, v) => store.set(k, v),
		removeItem: (k) => store.delete(k),
	}
}

/**
 * Inject an initial state value the way Nextcloud does.
 *
 * @param {string} appId The app the state belongs to.
 * @param {string} key The state key.
 * @param {*} value The carried value.
 */
function inject(appId, key, value) {
	const el = document.createElement('input')
	el.type = 'hidden'
	el.id = `initial-state-${appId}-${key}`
	el.value = Buffer.from(JSON.stringify(value)).toString('base64')
	document.body.appendChild(el)
}

/**
 * An axios-shaped client that answers every GET with the given value.
 *
 * @param {string|null} value The stored value the endpoint answers.
 * @return {object} The client, with jest mocks for get and put.
 */
function makeHttp(value = null) {
	return {
		get: jest.fn().mockResolvedValue({ data: { value } }),
		put: jest.fn().mockResolvedValue({ data: { value } }),
	}
}

describe('user preferences from initial state', () => {
	afterEach(() => {
		document.body.innerHTML = ''
		resetCarriedPreferences()
	})

	it('answers a carried value without a request', async () => {
		inject('dossiq', 'user_preferences', { 'columns.Cases': '["title","status"]' })
		const http = makeHttp('["other"]')
		await expect(readUserPreference('dossiq', 'columns.Cases', null, { http, storage: makeStorage() })).resolves.toEqual(['title', 'status'])
		expect(http.get).not.toHaveBeenCalled()
	})

	it('reads a key the snapshot does not hold as unset', async () => {
		inject('dossiq', 'user_preferences', {})
		const http = makeHttp('["x"]')
		await expect(readUserPreference('dossiq', 'cn_manual_order_Cases', [], { http, storage: makeStorage() })).resolves.toEqual([])
		expect(http.get).not.toHaveBeenCalled()
	})

	it('reads an empty PHP array as a snapshot with nothing set', async () => {
		inject('dossiq', 'user_preferences', [])
		const http = makeHttp('["x"]')
		await expect(readUserPreference('dossiq', 'columns.Cases', null, { http, storage: makeStorage() })).resolves.toBeNull()
		expect(http.get).not.toHaveBeenCalled()
	})

	it('falls back to the browser mirror for an unset carried key', async () => {
		inject('dossiq', 'user_preferences', {})
		const storage = makeStorage()
		storage.setItem('cn-preference:dossiq:cn_landing_page', JSON.stringify('cases'))
		await expect(readUserPreference('dossiq', 'cn_landing_page', null, { http: makeHttp(), storage })).resolves.toBe('cases')
	})

	it('asks the endpoint for a second read of the same key', async () => {
		inject('dossiq', 'user_preferences', { x: '1' })
		const http = makeHttp('2')
		await expect(readUserPreference('dossiq', 'x', null, { http, storage: makeStorage() })).resolves.toBe(1)
		await expect(readUserPreference('dossiq', 'x', null, { http, storage: makeStorage() })).resolves.toBe(2)
		expect(http.get).toHaveBeenCalledTimes(1)
	})

	it('asks the endpoint after a write of that key', async () => {
		inject('dossiq', 'user_preferences', { x: '1' })
		const http = makeHttp('3')
		await writeUserPreference('dossiq', 'x', 3, { http, storage: makeStorage() })
		await expect(readUserPreference('dossiq', 'x', null, { http, storage: makeStorage() })).resolves.toBe(3)
		expect(http.get).toHaveBeenCalledTimes(1)
	})

	it('asks the endpoint when the page carries nothing or no object', async () => {
		const http = makeHttp('"a"')
		await expect(readUserPreference('dossiq', 'x', null, { http, storage: makeStorage() })).resolves.toBe('a')
		resetCarriedPreferences()
		inject('dossiq', 'user_preferences', ['not', 'an', 'object'])
		await expect(readUserPreference('dossiq', 'x', null, { http, storage: makeStorage() })).resolves.toBe('a')
		expect(http.get).toHaveBeenCalledTimes(2)
	})

	it('keeps each app on its own snapshot', () => {
		inject('dossiq', 'user_preferences', { x: '1' })
		expect(takeCarriedPreference('pipelinq', 'x')).toBeNull()
		expect(takeCarriedPreference('dossiq', 'x')).toEqual({ value: '1' })
		expect(takeCarriedPreference('dossiq', 'x')).toBeNull()
	})

	it('hands the walkthrough loaders both keys from the snapshot', () => {
		inject('dossiq', 'user_preferences', { walkthrough_completed_version: '1.2.0' })
		expect(readPreloadedWalkthroughPreferences('dossiq', 'walkthrough_completed_version')).toEqual({
			seen: { value: '1.2.0' },
			progress: { value: null },
		})
	})

	it('prefers walkthrough_preferences over the snapshot', () => {
		inject('dossiq', 'walkthrough_preferences', { seen: '2.0.0', progress: null })
		inject('dossiq', 'user_preferences', { walkthrough_completed_version: '1.2.0' })
		expect(readPreloadedWalkthroughPreferences('dossiq', 'walkthrough_completed_version')).toEqual({
			seen: { value: '2.0.0' },
			progress: { value: null },
		})
	})

	it('leaves the walkthrough to its GETs without a config key', () => {
		inject('dossiq', 'user_preferences', { walkthrough_completed_version: '1.2.0' })
		expect(readPreloadedWalkthroughPreferences('dossiq')).toEqual({ seen: null, progress: null })
	})
})
