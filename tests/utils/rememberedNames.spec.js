/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A display name a lookup found is remembered in the tab for five minutes,
 * under the signed-in user, so the next page load names the same assignees
 * and teams without asking core autocomplete again.
 *
 * @spec openspec/changes/display-names-remembered-per-tab/specs/data-display/spec.md#requirement-a-resolved-display-name-is-remembered-in-the-tab-for-five-minutes
 */
import axios from '@nextcloud/axios'
import { getCurrentUser } from '@nextcloud/auth'

jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateOcsUrl: (path) => `/ocs/v2.php/${path}`,
}))

jest.mock('@nextcloud/auth', () => ({
	__esModule: true,
	getCurrentUser: jest.fn(() => ({ uid: 'admin', displayName: 'Admin' })),
	getRequestToken: jest.fn(() => 'token'),
}))

import { NAME_MEMORY_MS, forgetRememberedNames, recallName, rememberName } from '@/utils/rememberedNames.js'
import { resolveNextcloudUser, primeNextcloudUser } from '@/utils/userAutocomplete.js'
import { clearGroupNameCache, groupDisplayName, loadGroupDisplayName, primeGroupDisplayName } from '@/utils/groupAutocomplete.js'
import { clearUserDisplayNames, userDisplayName } from '@/utils/userDisplayName.js'

const userAnswer = { data: { ocs: { data: [{ id: 'hanna.bos', label: 'Hanna Bos', source: 'users' }] } } }
const groupAnswer = { data: { ocs: { data: [{ id: 'vergunningen', label: 'Team Vergunningen', source: 'groups' }] } } }

/** Settle pending promise chains. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

/** Clear the in-page caches, as a reload does, but keep the tab's storage. */
function reloadPage() {
	const saved = { ...window.sessionStorage }
	clearGroupNameCache()
	clearUserDisplayNames()
	for (const [key, value] of Object.entries(saved)) {
		window.sessionStorage.setItem(key, value)
	}
}

describe('rememberedNames', () => {
	let now
	beforeEach(() => {
		now = 1_800_000_000_000
		jest.spyOn(Date, 'now').mockImplementation(() => now)
		getCurrentUser.mockImplementation(() => ({ uid: 'admin', displayName: 'Admin' }))
		window.sessionStorage.clear()
		clearGroupNameCache()
		clearUserDisplayNames()
		global.fetch = undefined
	})
	afterEach(() => {
		jest.restoreAllMocks()
	})

	it('recalls a remembered name until five minutes have passed', () => {
		rememberName('user', 'hanna.bos', 'Hanna Bos')
		expect(recallName('user', 'hanna.bos')).toBe('Hanna Bos')
		expect(recallName('group', 'hanna.bos')).toBeNull()
		now += NAME_MEMORY_MS - 1
		expect(recallName('user', 'hanna.bos')).toBe('Hanna Bos')
		now += 2
		expect(recallName('user', 'hanna.bos')).toBeNull()
	})

	it('does not keep a label that is only the id', () => {
		rememberName('user', 'piet', 'piet')
		expect(recallName('user', 'piet')).toBeNull()
	})

	it('keeps names per signed-in user and not at all without one', () => {
		rememberName('user', 'hanna.bos', 'Hanna Bos')
		getCurrentUser.mockImplementation(() => ({ uid: 'other' }))
		expect(recallName('user', 'hanna.bos')).toBeNull()
		getCurrentUser.mockImplementation(() => null)
		rememberName('user', 'piet', 'Piet Jansen')
		expect(recallName('user', 'piet')).toBeNull()
		expect(Object.keys(window.sessionStorage)).toEqual(['cn-display-names:admin'])
	})

	it('forgets every name of the signed-in user', () => {
		rememberName('group', 'vergunningen', 'Team Vergunningen')
		forgetRememberedNames()
		expect(recallName('group', 'vergunningen')).toBeNull()
	})

	it('survives a broken stored value', () => {
		window.sessionStorage.setItem('cn-display-names:admin', '{not json')
		expect(recallName('user', 'hanna.bos')).toBeNull()
		rememberName('user', 'hanna.bos', 'Hanna Bos')
		expect(recallName('user', 'hanna.bos')).toBe('Hanna Bos')
	})

	it('answers a user lookup on the next page load without a request', async () => {
		axios.get = jest.fn(() => Promise.resolve(userAnswer))
		expect((await resolveNextcloudUser('hanna.bos')).label).toBe('Hanna Bos')
		expect(axios.get).toHaveBeenCalledTimes(1)
		reloadPage()
		expect((await resolveNextcloudUser('hanna.bos')).label).toBe('Hanna Bos')
		expect((await primeNextcloudUser('hanna.bos')).label).toBe('Hanna Bos')
		expect(userDisplayName('hanna.bos')).toBe('Hanna Bos')
		expect(axios.get).toHaveBeenCalledTimes(1)
	})

	it('asks again for a user that could not be resolved', async () => {
		axios.get = jest.fn(() => Promise.resolve({ data: { ocs: { data: [] } } }))
		expect((await resolveNextcloudUser('ghost')).label).toBe('ghost')
		reloadPage()
		await resolveNextcloudUser('ghost')
		expect(axios.get).toHaveBeenCalledTimes(2)
	})

	it('asks again for a user once five minutes have passed', async () => {
		axios.get = jest.fn(() => Promise.resolve(userAnswer))
		await resolveNextcloudUser('hanna.bos')
		now += NAME_MEMORY_MS + 1
		reloadPage()
		await resolveNextcloudUser('hanna.bos')
		expect(axios.get).toHaveBeenCalledTimes(2)
	})

	it('names a group on the next page load without a request', async () => {
		axios.get = jest.fn(() => Promise.resolve(groupAnswer))
		expect(await loadGroupDisplayName('vergunningen')).toBe('Team Vergunningen')
		expect(axios.get).toHaveBeenCalledTimes(1)
		// clearGroupNameCache forgets the tab's names too; a reload keeps them.
		reloadPage()
		expect(groupDisplayName('vergunningen')).toBe('Team Vergunningen')
		global.fetch = jest.fn(() => Promise.reject(new Error('no request expected')))
		primeGroupDisplayName('vergunningen')
		expect(await loadGroupDisplayName('vergunningen')).toBe('Team Vergunningen')
		await flush()
		expect(global.fetch).not.toHaveBeenCalled()
		expect(axios.get).toHaveBeenCalledTimes(1)
	})

	it('does not remember a group id that only fell back to itself', async () => {
		axios.get = jest.fn(() => Promise.resolve({ data: { ocs: { data: { groups: [] } } } }))
		expect(await loadGroupDisplayName('nobody')).toBe('nobody')
		reloadPage()
		expect(groupDisplayName('nobody')).toBeNull()
	})
})
