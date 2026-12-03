/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Presence when Nextcloud limits user enumeration (to the reader's groups,
 * phone book, or off): the user_status list then answers nothing, so the
 * people widget reads each listed person's status one by one.
 *
 * @spec openspec/changes/people-presence-per-user-fallback/specs/people-presence/spec.md
 */
const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({
	generateUrl: (url) => `/index.php${url}`,
	generateOcsUrl: (url, params = {}) => `/ocs/v2.php/${url.replace(/\{(\w+)\}/g, (m, k) => encodeURIComponent(params[k]))}`,
}))

import { flushPromises, mount } from '@vue/test-utils'
import CnPeopleWidget from '@/components/CnPeopleWidget/CnPeopleWidget.vue'
import { clearPeoplePages } from '@/components/CnPeopleWidget/peopleCache.js'
import { clearUserStatuses, fetchUserStatusesOf, MAX_SINGLE_READS } from '@/components/CnPeopleWidget/peopleStatus.js'

const users = [
	{ uid: 'sanne', displayName: 'Sanne' },
	{ uid: 'petra', displayName: 'Petra' },
	{ uid: 'thomas', displayName: 'Thomas' },
]
const single = {
	sanne: { userId: 'sanne', status: 'online', message: 'Aanwezig, balie 2', icon: null },
	petra: { userId: 'petra', status: 'away', message: 'Thuis', icon: '🏠' },
}

/**
 * Answer the OCS user status API: the list as given, a single status from
 * `single`, 404 for anyone else.
 *
 * @param {object[]} list What the list answers.
 */
function answer(list) {
	mockGet.mockImplementation(async (url) => {
		if (url.endsWith('apps/user_status/api/v1/statuses')) {
			return { data: { ocs: { data: list } } }
		}
		const m = url.match(/apps\/user_status\/api\/v1\/statuses\/([^/?]+)$/)
		if (m && single[decodeURIComponent(m[1])]) {
			return { data: { ocs: { data: single[decodeURIComponent(m[1])] } } }
		}
		const error = new Error('404')
		error.response = { status: 404 }
		throw error
	})
}

/**
 * Mount the widget on a source without its own statuses.
 *
 * @return {Promise<object>} The wrapper.
 */
async function widget() {
	clearPeoplePages()
	const dataSource = { fetchPeople: jest.fn().mockResolvedValue({ users, total: 3, hasMore: false }) }
	const wrapper = mount(CnPeopleWidget, { propsData: { content: { layout: 'list', showFields: { status: true }, presenceSummary: true }, dataSource } })
	await flushPromises()
	await flushPromises()
	return wrapper
}

beforeEach(() => {
	mockGet.mockReset()
	clearUserStatuses()
})

describe('CnPeopleWidget presence when the status list answers nothing', () => {
	it('reads each listed person one by one', async () => {
		answer([])
		const wrapper = await widget()
		const shown = wrapper.findAll('[data-testid="cn-people-status"]').map((el) => el.text())
		expect(shown).toEqual(['Aanwezig, balie 2', '🏠 Thuis', 'Offline'])
		expect(wrapper.find('[data-testid="cn-people-presence"]').text()).toBe('2 of 3 present')
	})

	it('reads nobody one by one when the list answers', async () => {
		answer([{ userId: 'sanne', status: 'online', message: '' }])
		const wrapper = await widget()
		const urls = mockGet.mock.calls.map(([url]) => url)
		expect(urls.filter((url) => /statuses\/\w+$/.test(url))).toEqual([])
		expect(wrapper.findAll('[data-testid="cn-people-status"]').map((el) => el.text())).toEqual(['Present', 'Offline', 'Offline'])
	})
})

describe('fetchUserStatusesOf', () => {
	it('leaves out who has no status and keeps answers a minute', async () => {
		answer([])
		expect(await fetchUserStatusesOf(['sanne', 'thomas', 'sanne'])).toEqual({
			sanne: { status: 'online', message: 'Aanwezig, balie 2', icon: '' },
		})
		expect(mockGet).toHaveBeenCalledTimes(2)
		await fetchUserStatusesOf(['sanne', 'thomas'])
		expect(mockGet).toHaveBeenCalledTimes(2)
		await fetchUserStatusesOf(['sanne'], true)
		expect(mockGet).toHaveBeenCalledTimes(3)
	})

	it('reads at most MAX_SINGLE_READS people', async () => {
		answer([])
		await fetchUserStatusesOf(Array.from({ length: MAX_SINGLE_READS + 20 }, (_, i) => `u${i}`))
		expect(mockGet).toHaveBeenCalledTimes(MAX_SINGLE_READS)
	})
})
