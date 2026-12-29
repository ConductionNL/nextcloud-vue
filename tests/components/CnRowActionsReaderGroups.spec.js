/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A row action gated on `readerGroups` is drawn for members of a listed group
 * only, and for nobody until the reader's groups are known.
 *
 * @spec openspec/changes/endpoint-source-crud/specs/endpoint-source-crud/spec.md
 */
import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import CnRowActions from '../../src/components/CnRowActions/CnRowActions.vue'
import { resetVisibilityCache } from '../../src/utils/widgetVisibility.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({
	generateOcsUrl: (path, params) => '/ocs/v2.php' + path.replace('{userId}', params && params.userId),
	generateUrl: (path) => path,
}))

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const actions = [
	{ label: 'Edit', handler: jest.fn() },
	{ label: 'Purge', handler: jest.fn(), visibleWhen: { readerGroups: ['admin'] } },
]

/**
 * Mount a row's actions for a reader with these groups and wait for the lookup.
 *
 * @param {string} user The signed-in user id (each test uses its own, the group lookup is cached per user).
 * @param {string[]} groups The reader's group ids.
 * @return {Promise<{wrapper: object, before: string[], after: string[]}>} The labels drawn before and after the groups arrive.
 */
async function labelsFor(user, groups) {
	window.OC = { currentUser: user }
	axios.get.mockResolvedValue({ data: { ocs: { data: { groups } } } })
	const wrapper = mount(CnRowActions, { propsData: { actions, row: { id: 'r1' } } })
	const before = wrapper.vm.visibleActions.map((a) => a.label)
	await flush()
	await flush()
	return { wrapper, before, after: wrapper.vm.visibleActions.map((a) => a.label) }
}

describe('CnRowActions: readerGroups', () => {
	beforeEach(() => {
		resetVisibilityCache()
		axios.get.mockReset()
	})

	it('draws the gated action for a member of the listed group', async () => {
		const { after } = await labelsFor('root-user', ['admin'])
		expect(after).toEqual(['Edit', 'Purge'])
	})

	it('does not draw it for a reader outside the group', async () => {
		const { after } = await labelsFor('plain-user', ['staff'])
		expect(after).toEqual(['Edit'])
	})

	it('keeps it hidden until the groups are known', async () => {
		const { before } = await labelsFor('slow-user', ['admin'])
		expect(before).toEqual(['Edit'])
	})
})
