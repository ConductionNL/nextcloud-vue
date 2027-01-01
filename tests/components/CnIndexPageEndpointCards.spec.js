/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An endpoint index in the cards view draws each row as a card carrying its
 * row actions, as the table view offers them (nextcloud-vue#3765,
 * endpoint-source-crud).
 */
const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}`, generateOcsUrl: (url) => `/ocs${url}` }))

import { flushPromises, mount } from '@vue/test-utils'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

const RowActions = { name: 'CnRowActions', props: ['actions', 'row'], template: '<div class="row-actions">{{ actions.map((a) => a.label).join(",") }}</div>' }

describe('an endpoint index in the cards view', () => {
	it('draws a card per row with its row actions', async () => {
		mockGet.mockResolvedValue({ data: { results: [{ id: 'd1', title: 'Gemeente' }, { id: 'd2', title: 'Burger' }] } })
		const wrapper = mount(CnIndexPage, {
			props: {
				title: 'Dictionary',
				entitySource: 'endpoint',
				sourceConfig: { url: '/apps/filinq/api/dictionary' },
				viewMode: 'cards',
				actions: [{ id: 'archive', label: 'Archive' }],
			},
			global: {
				mocks: { $router: { push: jest.fn() }, $route: { query: {}, params: {}, name: 'Dictionary' } },
				stubs: { CnActionsBar: true, CnPagination: true, CnContextMenu: true, CnIndexSidebar: true, CnRowActions: RowActions },
			},
		})
		await flushPromises()

		const actions = wrapper.findAll('.row-actions')
		expect(actions).toHaveLength(2)
		expect(actions[0].text()).toContain('Archive')
		expect(wrapper.text()).toContain('Gemeente')
	})
})
