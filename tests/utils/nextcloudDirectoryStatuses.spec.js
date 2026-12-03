/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Nextcloud answers the user status list with nothing whenever user
 * enumeration is off or limited to the reader's groups, but still answers a
 * status per user id. The directory then reads the people one by one.
 *
 * @spec openspec/changes/people-presence-per-user-fallback/specs/people-presence/spec.md#requirement-the-people-widget-can-show-presence
 */
jest.mock('@nextcloud/router', () => ({ generateOcsUrl: (url, params = {}) => `/ocs/v2.php/${url.replace('{uid}', params.uid)}` }))

const { fetchStatuses, fetchStatusesOf, MAX_STATUS_READS } = require('../../src/utils/nextcloudDirectory.js')

const ocs = (data) => ({ data: { ocs: { data } } })
const ONE = {
	sanne: { userId: 'sanne', status: 'online', message: 'Aanwezig, balie 2' },
	petra: { userId: 'petra', status: 'away', message: 'Thuis', icon: '🏠' },
}

/**
 * An axios whose list answers `list` and whose per-user reads answer ONE (404 otherwise).
 *
 * @param {Array<object>} list The list answer.
 * @return {object} The axios mock.
 */
function axiosWith(list) {
	return {
		get: jest.fn(async (url) => {
			if (url.endsWith('/statuses')) {
				return ocs(list)
			}
			const uid = url.split('/').pop()
			if (ONE[uid]) {
				return ocs(ONE[uid])
			}
			throw Object.assign(new Error('404'), { response: { status: 404 } })
		}),
	}
}

describe('fetchStatuses', () => {
	it('keeps the list and reads nobody one by one when the list answers', async () => {
		const axios = axiosWith([{ userId: 'tim', status: 'online' }])
		expect(await fetchStatuses(axios, ['sanne'])).toEqual({ tim: { userId: 'tim', status: 'online' } })
		expect(axios.get).toHaveBeenCalledTimes(1)
	})

	it('reads the named people one by one when the list answers nothing', async () => {
		const axios = axiosWith([])
		const statuses = await fetchStatuses(axios, ['sanne', 'petra', 'thomas'])
		expect(Object.keys(statuses).sort()).toEqual(['petra', 'sanne'])
		expect(statuses.sanne.message).toBe('Aanwezig, balie 2')
	})

	it('answers nothing without people to read', async () => {
		const axios = axiosWith([])
		expect(await fetchStatuses(axios)).toEqual({})
		expect(axios.get).toHaveBeenCalledTimes(1)
	})

	it('reads nobody one by one when the list itself fails', async () => {
		const axios = {
			get: jest.fn(async () => {
				throw new Error('off')
			}),
		}
		expect(await fetchStatuses(axios, ['sanne'])).toEqual({})
		expect(axios.get).toHaveBeenCalledTimes(1)
	})
})

describe('fetchStatusesOf', () => {
	it('reads each person once, skips empty ids and stops at the cap', async () => {
		const axios = axiosWith([])
		const ids = ['sanne', 'sanne', '', null, ...Array.from({ length: 200 }, (_, i) => `u${i}`)]
		await fetchStatusesOf(axios, ids)
		expect(axios.get).toHaveBeenCalledTimes(MAX_STATUS_READS)
		expect(axios.get.mock.calls[0][0]).toBe('/ocs/v2.php/apps/user_status/api/v1/statuses/sanne')
	})
})
