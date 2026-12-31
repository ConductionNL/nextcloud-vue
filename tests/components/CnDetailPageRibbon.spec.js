/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * A detail page draws its `api-call` header actions that say `ribbon: true`
 * as one row of buttons beside the status pill, and keeps them out of the
 * Actions menu.
 *
 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-a-detail-page-shows-its-lifecycle-api-call-actions-as-one-ribbon
 */
import { mount } from '@vue/test-utils'
import CnDetailPage from '../../src/components/CnDetailPage/CnDetailPage.vue'

const APPROVE = { id: 'approve', type: 'api-call', label: 'Approve', url: '/apps/x/api/items/@objectId/approve', ribbon: true }
const ARCHIVE = { id: 'archive', type: 'api-call', label: 'Archive', url: '/apps/x/api/items/@objectId/archive' }

function mountPage(headerActions) {
	return mount(CnDetailPage, {
		props: {
			title: 'Item',
			objectId: 'i-1',
			headerActions,
			statusPill: { field: 'status' },
		},
		global: {
			provide: { cnTranslate: (key) => key },
			mocks: { $router: { push: jest.fn() }, $route: { query: {}, params: {} } },
			stubs: { CnActionButtons: { props: ['actions', 'display'], template: '<div class="actions" :data-ids="actions.map((a) => a.id).join()" :data-display="display" />' } },
		},
	})
}

describe('CnDetailPage ribbon', () => {
	it('splits the ribbon actions from the menu actions', () => {
		const wrapper = mountPage([APPROVE, ARCHIVE])

		expect(wrapper.vm.ribbonActionList.map((a) => a.id)).toEqual(['approve'])
		expect(wrapper.vm.menuHeaderActionList.map((a) => a.id)).toEqual(['archive'])
	})

	it('draws the ribbon as buttons, apart from the menu instance', () => {
		const wrapper = mountPage([APPROVE, ARCHIVE])

		const ribbon = wrapper.find('[data-testid="cn-detail-page-ribbon"]')
		expect(ribbon.exists()).toBe(true)
		expect(ribbon.attributes('data-ids')).toBe('approve')
		expect(ribbon.attributes('data-display')).toBeUndefined()
		expect(wrapper.find('[data-testid="cn-detail-page-header-actions"]').attributes('data-ids')).toBe('archive')
	})

	it('draws no ribbon when no action asks for it', () => {
		const wrapper = mountPage([ARCHIVE])

		expect(wrapper.find('[data-testid="cn-detail-page-ribbon"]').exists()).toBe(false)
	})
})
