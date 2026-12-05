/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The people widget's status list read stays inside Nextcloud's limit:
 * user_status answers a `limit` above 500 with a 500 error (Nextcloud 34),
 * which left everyone offline. The list is read in pages of 500.
 *
 * @spec openspec/changes/people-presence/specs/people-presence/spec.md
 */
const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({
	generateOcsUrl: (url) => `/ocs/v2.php/${url}`,
}))

import { clearUserStatuses, fetchUserStatuses, LIST_PAGE_SIZE, MAX_LIST_PAGES } from '@/components/CnPeopleWidget/peopleStatus.js'

/**
 * A page of statuses, user ids u<from>..u<from+count-1>.
 *
 * @param {number} from First index.
 * @param {number} count How many.
 * @return {object} The axios answer.
 */
function page(from, count) {
	const data = []
	for (let i = from; i < from + count; i++) {
		data.push({ userId: `u${i}`, status: 'online', message: '', icon: null })
	}
	return { data: { ocs: { data } } }
}

describe('fetchUserStatuses list pages', () => {
	beforeEach(() => {
		mockGet.mockReset()
		clearUserStatuses()
	})

	it('never asks for more than 500 at a time', async () => {
		mockGet.mockImplementation(async (url, config) => {
			if (config.params.limit > 500) {
				const error = new Error('500')
				error.response = { status: 500 }
				throw error
			}
			return page(0, 3)
		})
		const all = await fetchUserStatuses(true)
		expect(LIST_PAGE_SIZE).toBe(500)
		expect(mockGet).toHaveBeenCalledTimes(1)
		expect(mockGet.mock.calls[0][1].params).toEqual({ limit: 500, offset: 0 })
		expect(Object.keys(all)).toEqual(['u0', 'u1', 'u2'])
		expect(all.u0).toEqual({ status: 'online', message: '', icon: '' })
	})

	it('reads the next page while a page is full', async () => {
		mockGet.mockImplementation(async (url, config) => {
			const { offset } = config.params
			return offset === 0 ? page(0, 500) : page(500, 20)
		})
		const all = await fetchUserStatuses(true)
		expect(mockGet).toHaveBeenCalledTimes(2)
		expect(mockGet.mock.calls[1][1].params).toEqual({ limit: 500, offset: 500 })
		expect(Object.keys(all)).toHaveLength(520)
		expect(all.u519.status).toBe('online')
	})

	it('stops after the last page it may read', async () => {
		mockGet.mockImplementation(async (url, config) => page(config.params.offset, 500))
		const all = await fetchUserStatuses(true)
		expect(mockGet).toHaveBeenCalledTimes(MAX_LIST_PAGES)
		expect(Object.keys(all)).toHaveLength(MAX_LIST_PAGES * 500)
	})

	it('answers an empty list with no statuses', async () => {
		mockGet.mockResolvedValue({ data: { ocs: { data: [] } } })
		expect(await fetchUserStatuses(true)).toEqual({})
		expect(mockGet).toHaveBeenCalledTimes(1)
	})
})
