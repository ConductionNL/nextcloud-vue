/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A negated condition (`{ not: { readerGroups: ['admin'] } }`) on an index
 * notice, the Add button and a header action: hidden from an administrator,
 * shown to every other reader, and hidden while the groups cannot be read.
 *
 * @spec openspec/changes/visible-when-not/specs/visible-when-reader-groups/spec.md#requirement-a-visiblewhen-condition-can-be-negated
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount, shallowMount } from '@vue/test-utils'
import { ref } from 'vue'
import CnActionButtons from '../../src/components/CnActionButtons/CnActionButtons.vue'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'
import { resetVisibilityCache } from '../../src/utils/widgetVisibility.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({
	generateOcsUrl: (path, params) => '/ocs/v2.php' + path.replace('{userId}', params && params.userId),
	generateUrl: (path) => path,
}))

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const NOT_ADMIN = { not: { readerGroups: ['admin'] } }
const NOTICE = { text: 'This page is read-only. Only administrators can create, edit, or delete entries here.', visibleWhen: NOT_ADMIN }

/**
 * Answer the groups request with these ids.
 *
 * @param {string[]} groups The group ids.
 */
function answerGroups(groups) {
	axios.get.mockResolvedValue({ data: { ocs: { data: { groups } } } })
}

/**
 * Mount an index page with the negated notice and Add button and let the groups arrive.
 *
 * @return {Promise<object>} The wrapper.
 */
async function indexPage() {
	const wrapper = shallowMount(CnIndexPage, { props: { objects: [], notice: NOTICE, addVisibleWhen: NOT_ADMIN } })
	await flushPromises()
	await flush()
	await flushPromises()
	return wrapper
}

/**
 * The ids of the header actions a reader sees.
 *
 * @return {Promise<string[]>} The visible action ids.
 */
async function visibleActions() {
	const wrapper = mount(CnActionButtons, {
		propsData: {
			actions: [
				{ id: 'request-access', label: 'Request edit access', type: 'navigate', route: 'Home', visibleWhen: NOT_ADMIN },
				{ id: 'always', label: 'Always', type: 'navigate', route: 'Home' },
			],
		},
		provide: { cnObjectContext: ref({ objectId: 'c-1', object: { id: 'c-1' } }) },
		mocks: { $router: { push: jest.fn() } },
	})
	await flush()
	await flush()
	return wrapper.vm.visibleActions.map((action) => action.id)
}

describe('visibleWhen not on page elements', () => {
	beforeEach(() => {
		resetVisibilityCache()
		axios.get.mockReset()
		window.OC = { currentUser: 'anouk' }
		jest.spyOn(console, 'error').mockImplementation(() => {})
	})

	afterEach(() => {
		jest.restoreAllMocks()
	})

	it('hides the notice and the Add button from an administrator', async () => {
		answerGroups(['admin'])
		const wrapper = await indexPage()
		expect(wrapper.vm.noticeShown).toBe(false)
		expect(wrapper.vm.effectiveShowAdd).toBe(false)
	})

	it('shows the notice to every other reader', async () => {
		answerGroups(['catalogus-lezers'])
		const wrapper = await indexPage()
		expect(wrapper.vm.noticeShown).toBe(true)
		expect(wrapper.vm.effectiveShowAdd).toBe(true)
	})

	it('keeps the notice hidden when the group lookup fails', async () => {
		axios.get.mockRejectedValue(new Error('down'))
		const wrapper = await indexPage()
		expect(wrapper.vm.noticeShown).toBe(false)
	})

	it('hides a negated header action from a member of the group', async () => {
		answerGroups(['admin'])
		expect(await visibleActions()).toEqual(['always'])
	})

	it('shows a negated header action to a reader outside the group', async () => {
		answerGroups(['catalogus-lezers'])
		expect(await visibleActions()).toEqual(['request-access', 'always'])
	})
})
