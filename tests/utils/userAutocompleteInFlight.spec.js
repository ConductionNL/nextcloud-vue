/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A user name lookup that is still running is shared: a record page that
 * names the same person in its header and a data card asks the autocomplete
 * endpoint once. A settled lookup is forgotten.
 *
 * @spec openspec/changes/detail-page-record-read-once/specs/detail-page-record-read/spec.md#requirement-a-user-name-lookup-that-is-running-is-shared
 */
import axios from '@nextcloud/axios'

jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateOcsUrl: (path) => `/ocs/v2.php/${path}`,
}))

jest.mock('@nextcloud/auth', () => ({
	__esModule: true,
	getCurrentUser: jest.fn(() => null),
}))

import { resolveNextcloudUser } from '@/utils/userAutocomplete.js'

const answer = { data: { ocs: { data: [{ id: 'hanna.bos', label: 'Hanna Bos', source: 'users' }] } } }

describe('resolveNextcloudUser in flight', () => {
	it('asks once for lookups of one uid that run at the same time', async () => {
		let settle
		axios.get = jest.fn(() => new Promise((resolve) => {
			settle = resolve
		}))
		const both = Promise.all([resolveNextcloudUser('hanna.bos'), resolveNextcloudUser('hanna.bos')])
		expect(axios.get).toHaveBeenCalledTimes(1)
		settle(answer)
		const [a, b] = await both
		expect(a.label).toBe('Hanna Bos')
		expect(b.label).toBe('Hanna Bos')
	})

	it('asks again once the lookup has settled', async () => {
		axios.get = jest.fn(() => Promise.resolve(answer))
		await resolveNextcloudUser('hanna.bos')
		await resolveNextcloudUser('hanna.bos')
		expect(axios.get).toHaveBeenCalledTimes(2)
	})

	it('keeps different uids apart', async () => {
		axios.get = jest.fn(() => Promise.resolve(answer))
		const [a, b] = await Promise.all([resolveNextcloudUser('hanna.bos'), resolveNextcloudUser('piet')])
		expect(axios.get).toHaveBeenCalledTimes(2)
		expect(a.label).toBe('Hanna Bos')
		expect(b).toEqual({ id: 'piet', label: 'piet' })
	})

	it('falls back to the uid for every sharer when the lookup fails', async () => {
		axios.get = jest.fn(() => Promise.reject(new Error('down')))
		const [a, b] = await Promise.all([resolveNextcloudUser('hanna.bos'), resolveNextcloudUser('hanna.bos')])
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(a).toEqual({ id: 'hanna.bos', label: 'hanna.bos' })
		expect(b).toEqual(a)
	})
})
