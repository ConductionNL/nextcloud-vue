/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A list page starts its cells' user and group name lookups when the rows
 * arrive, sent at once with fetch, and the cells share them.
 */
import axios from '@nextcloud/axios'

jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateOcsUrl: (path) => `/ocs/v2.php/${path}`,
}))

jest.mock('@nextcloud/auth', () => ({
	__esModule: true,
	getCurrentUser: jest.fn(() => ({ uid: 'admin', displayName: 'Admin Person' })),
	getRequestToken: jest.fn(() => 'tok'),
}))

import { fetchAutocompleteNow } from '@/utils/autocompleteNow.js'
import { clearGroupNameCache, groupDisplayName, loadGroupDisplayName, primeGroupDisplayName } from '@/utils/groupAutocomplete.js'
import { primeCellNameLookups } from '@/utils/primeCellNames.js'
import { primeNextcloudUser, resolveNextcloudUser } from '@/utils/userAutocomplete.js'
import { clearUserDisplayNames, userDisplayName } from '@/utils/userDisplayName.js'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

/**
 * A fetch answer with the given suggestions.
 *
 * @param {Array<object>} data The suggestions.
 * @return {Promise<object>} The response.
 */
function answer(data) {
	return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ocs: { data } }) })
}

/**
 * The query of the nth fetch call.
 *
 * @param {number} n The call index.
 * @return {URLSearchParams} The query.
 */
function queryOf(n) {
	return new URL(global.fetch.mock.calls[n][0], 'http://x').searchParams
}

beforeEach(() => {
	clearGroupNameCache()
	clearUserDisplayNames()
	axios.get = jest.fn(() => Promise.resolve({ data: { ocs: { data: [] } } }))
	global.fetch = jest.fn((url) => {
		const q = new URL(url, 'http://x').searchParams
		if (q.get('shareTypes[]') === '1') {
			return answer([{ id: q.get('search'), label: `Team ${q.get('search')}`, source: 'groups' }])
		}
		return answer([{ id: q.get('search'), label: `Name of ${q.get('search')}`, source: 'users' }])
	})
})

afterEach(() => {
	delete global.fetch
})

describe('fetchAutocompleteNow', () => {
	it('sends the request in the calling task, with the OCS and request-token headers', async () => {
		const pending = fetchAutocompleteNow('sales', 1)
		expect(global.fetch).toHaveBeenCalledTimes(1)
		const [url, init] = global.fetch.mock.calls[0]
		expect(url.startsWith('/ocs/v2.php/core/autocomplete/get?')).toBe(true)
		expect(queryOf(0).get('search')).toBe('sales')
		expect(queryOf(0).get('shareTypes[]')).toBe('1')
		expect(init.headers['OCS-APIRequest']).toBe('true')
		expect(init.headers.requesttoken).toBe('tok')
		await expect(pending).resolves.toEqual([{ id: 'sales', label: 'Team sales', source: 'groups' }])
	})

	it('rejects on an HTTP error', async () => {
		global.fetch = jest.fn(() => Promise.resolve({ ok: false, status: 500 }))
		await expect(fetchAutocompleteNow('x', 0)).rejects.toThrow('500')
	})
})

describe('primeGroupDisplayName', () => {
	it('caches the name and the cells share the running lookup', async () => {
		primeGroupDisplayName('sales')
		const fromCell = loadGroupDisplayName('sales')
		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(axios.get).not.toHaveBeenCalled()
		await expect(fromCell).resolves.toBe('Team sales')
		expect(groupDisplayName('sales')).toBe('Team sales')
	})

	it('falls back to the axios lookup (with its provisioning fallback) when autocomplete fails', async () => {
		global.fetch = jest.fn(() => Promise.reject(new Error('down')))
		axios.get = jest.fn()
			.mockResolvedValueOnce({ data: { ocs: { data: [] } } })
			.mockResolvedValueOnce({ data: { ocs: { data: { groups: ['sales'] } } } })
		primeGroupDisplayName('sales')
		await expect(loadGroupDisplayName('sales')).resolves.toBe('sales')
		expect(axios.get.mock.calls[1][0]).toBe('/ocs/v2.php/cloud/groups')
	})

	it('reads the id when autocomplete names other groups only', async () => {
		global.fetch = jest.fn(() => answer([{ id: 'salesforce', label: 'Salesforce', source: 'groups' }]))
		primeGroupDisplayName('sales')
		await expect(loadGroupDisplayName('sales')).resolves.toBe('sales')
	})

	it('asks nothing for a known or empty id', async () => {
		primeGroupDisplayName('sales')
		await flush()
		primeGroupDisplayName('sales')
		primeGroupDisplayName('')
		expect(global.fetch).toHaveBeenCalledTimes(1)
	})
})

describe('primeNextcloudUser', () => {
	it('is shared with a running resolveNextcloudUser', async () => {
		const primed = primeNextcloudUser('hanna')
		const resolved = resolveNextcloudUser('hanna')
		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(axios.get).not.toHaveBeenCalled()
		await expect(resolved).resolves.toEqual(expect.objectContaining({ id: 'hanna', label: 'Name of hanna' }))
		await expect(primed).resolves.toEqual(expect.objectContaining({ label: 'Name of hanna' }))
	})

	it('answers the signed-in user without a request', async () => {
		await expect(primeNextcloudUser('admin')).resolves.toEqual(expect.objectContaining({ label: 'Admin Person' }))
		expect(global.fetch).not.toHaveBeenCalled()
	})

	it('falls back to the uid when the lookup fails', async () => {
		global.fetch = jest.fn(() => Promise.reject(new Error('down')))
		await expect(primeNextcloudUser('piet')).resolves.toEqual({ id: 'piet', label: 'piet' })
	})
})

describe('primeCellNameLookups', () => {
	const rows = [
		{ id: 1, assignedGroup: 'team-a', assignee: 'hanna', owner: { uid: 'x' } },
		{ id: 2, assignedGroup: ['team-a', 'team-b'], assignee: 'admin' },
		{ id: 3, assignedGroup: '', assignee: '' },
	]

	it('asks each group and user a group or avatar column shows, once', async () => {
		primeCellNameLookups(rows, [
			{ key: 'assignedGroup', widget: 'group' },
			{ key: 'assignee', widget: 'avatar', widgetProps: { user: true } },
		])
		const asked = global.fetch.mock.calls.map((_, n) => `${queryOf(n).get('shareTypes[]')}:${queryOf(n).get('search')}`)
		expect(asked.sort()).toEqual(['0:hanna', '1:team-a', '1:team-b'])
		await flush()
		expect(groupDisplayName('team-b')).toBe('Team team-b')
		expect(userDisplayName('hanna')).toBe('Name of hanna')
		expect(global.fetch).toHaveBeenCalledTimes(3)
	})

	it('reads an avatar group from groupField when the cell holds no user', () => {
		primeCellNameLookups([{ id: 1, team: ['ops'] }], [{ key: 'lead', widget: 'avatar', widgetProps: { groupField: 'team' } }])
		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(queryOf(0).get('search')).toBe('ops')
	})

	it('skips an avatar whose name comes from nameField, and columns of other widgets', () => {
		primeCellNameLookups([{ id: 1, assignee: 'hanna', assigneeName: 'Hanna B.', g: 'x' }], [
			{ key: 'assignee', widget: 'avatar', widgetProps: { user: true, nameField: 'assigneeName' } },
			{ key: 'g', widget: 'badge' },
			{ key: 'g', widget: 'group', template: '{g}' },
		])
		expect(global.fetch).not.toHaveBeenCalled()
	})

	it('does nothing without rows or columns', () => {
		primeCellNameLookups([], [{ key: 'g', widget: 'group' }])
		primeCellNameLookups(null, null)
		expect(global.fetch).not.toHaveBeenCalled()
	})
})
