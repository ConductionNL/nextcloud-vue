/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A detail grid widget gated on `readerGroups` is drawn for members of a
 * listed group only; the server still decides on every call it makes.
 *
 * @spec openspec/changes/endpoint-source-crud/specs/endpoint-source-crud/spec.md
 */
import axios from '@nextcloud/axios'
import { flushPromises, shallowMount } from '@vue/test-utils'
import CnDetailPage from '../../src/components/CnDetailPage/CnDetailPage.vue'
import { resetVisibilityCache } from '../../src/utils/widgetVisibility.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({
	generateOcsUrl: (path, params) => '/ocs/v2.php' + path.replace('{userId}', params && params.userId),
	generateUrl: (path) => path,
}))

const WIDGETS = [
	{ id: 'summary', type: 'stat', title: 'Summary' },
	{ id: 'admin-only', type: 'stat', title: 'Admin only', visibleWhen: { readerGroups: ['admin'] } },
]

const LAYOUT = WIDGETS.map((w, i) => ({ id: String(i), widgetId: w.id, gridX: 0, gridY: i * 2, gridWidth: 12, gridHeight: 2 }))

function makeStore(object) {
	return {
		objects: { 'dossiq-case': { 'case-1': object } },
		schemas: {},
		objectTypeRegistry: {},
		registerObjectType: jest.fn(),
		fetchObject: jest.fn(async () => null),
		fetchSchema: jest.fn(async () => null),
	}
}

function mountPage(object, extra = {}, provide = {}) {
	return shallowMount(CnDetailPage, {
		props: {
			title: 'Case',
			register: 'dossiq',
			schema: 'case',
			objectId: 'case-1',
			objectStore: makeStore(object),
			widgets: WIDGETS,
			layout: LAYOUT,
			...extra,
		},
		global: {
			provide,
			mocks: { t: (_a, s) => s, $route: { params: {}, query: {}, name: 'case' }, $router: { push: jest.fn(), replace: jest.fn() } },
		},
	})
}

const ids = (w) => w.vm.bodyGridLayout.map((i) => i.widgetId)

/**
 * Mount a singleton detail page for a reader in these groups and wait for the lookup.
 *
 * @param {string} user The signed-in user id (the group lookup is cached per user).
 * @param {string[]} groups The reader's group ids.
 * @return {Promise<string[]>} The widget ids drawn.
 */
async function widgetsFor(user, groups) {
	window.OC = { currentUser: user }
	axios.get.mockResolvedValue({ data: { ocs: { data: { groups } } } })
	const w = mountPage({ id: 'case-1' })
	await flushPromises()
	await flushPromises()
	const drawn = ids(w)
	w.unmount()
	return drawn
}

describe('CnDetailPage: a widget gated on readerGroups', () => {
	beforeEach(() => {
		resetVisibilityCache()
		axios.get.mockReset()
	})

	it('is drawn for a member of the listed group', async () => {
		expect(await widgetsFor('detail-admin', ['admin'])).toEqual(['summary', 'admin-only'])
	})

	it('is not drawn for a reader outside it', async () => {
		expect(await widgetsFor('detail-staff', ['staff'])).toEqual(['summary'])
	})
})
