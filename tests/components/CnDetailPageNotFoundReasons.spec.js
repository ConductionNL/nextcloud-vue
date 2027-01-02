/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A detail page over an endpoint says why the record is not there: the not-found
 * state shows the message picked by the reason the 404 answered with
 * (`config.notFoundReasons`, nextcloud-vue#4015).
 *
 * @spec openspec/changes/detail-not-found-reasons/specs/detail-page/spec.md
 */
const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}`, generateOcsUrl: (url) => `/ocs${url}` }))

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import CnDetailPage from '../../src/components/CnDetailPage/CnDetailPage.vue'

const REASONS = {
	reasonPath: 'reason',
	messages: { expired: 'This share has expired.', revoked: 'This share was revoked.' },
	default: 'This share cannot be checked.',
}

/**
 * Mount an endpoint detail page on a record id.
 *
 * @param {object} extra Extra props.
 * @return {object} The wrapper.
 */
function mountPage(extra = {}) {
	return mount(CnDetailPage, {
		props: {
			title: 'Share',
			objectId: 's1',
			entitySource: 'endpoint',
			sourceConfig: { url: '/apps/learniq/api/shares/{id}/verify' },
			...extra,
		},
		global: {
			provide: { cnTranslate: (text) => `T:${text}` },
			stubs: {
				NcBreadcrumbs: { template: '<nav><slot /></nav>' },
				NcBreadcrumb: { props: ['name'], template: '<span>{{ name }}</span>' },
				NcEmptyContent: { props: ['name', 'description'], template: '<div class="empty">{{ description }}</div>' },
				CnDashboardGrid: { template: '<div />' },
				CnDetailWidgetHost: { template: '<div />' },
			},
		},
	})
}

const refused = (status, data) => Object.assign(new Error('refused'), { response: { status, data } })

beforeEach(() => {
	setActivePinia(createPinia())
	mockGet.mockReset()
})

describe('CnDetailPage notFoundReasons', () => {
	it('shows the message of the reason the endpoint answered', async () => {
		mockGet.mockRejectedValue(refused(404, { reason: 'expired' }))
		const wrapper = mountPage({ notFoundReasons: REASONS })
		await flushPromises()

		expect(wrapper.vm.objectNotFound).toBe(true)
		expect(wrapper.find('.empty').text()).toBe('T:This share has expired.')
	})

	it('reads the reason from the declared path', async () => {
		mockGet.mockRejectedValue(refused(404, { error: { why: 'revoked' } }))
		const wrapper = mountPage({ notFoundReasons: { ...REASONS, reasonPath: 'error.why' } })
		await flushPromises()

		expect(wrapper.find('.empty').text()).toBe('T:This share was revoked.')
	})

	it('says the default for a reason it does not know, and for an answer with no body', async () => {
		mockGet.mockRejectedValueOnce(refused(404, { reason: 'moon' }))
		const unknown = mountPage({ notFoundReasons: REASONS })
		await flushPromises()
		expect(unknown.find('.empty').text()).toBe('T:This share cannot be checked.')

		mockGet.mockRejectedValueOnce(refused(404, undefined))
		const bodyless = mountPage({ notFoundReasons: REASONS })
		await flushPromises()
		expect(bodyless.find('.empty').text()).toBe('T:This share cannot be checked.')
	})

	it('keeps the library text without a default to say', async () => {
		mockGet.mockRejectedValue(refused(404, { reason: 'moon' }))
		const wrapper = mountPage({ notFoundReasons: { messages: { expired: 'Expired.' } } })
		await flushPromises()

		expect(wrapper.vm.notFoundLabels.description).toBe('This item does not exist or has been deleted.')
	})

	it('leaves the not-found state alone on a page without notFoundReasons', async () => {
		mockGet.mockRejectedValue(refused(404, { reason: 'expired' }))
		const wrapper = mountPage()
		await flushPromises()

		expect(wrapper.vm.objectNotFound).toBe(true)
		expect(wrapper.vm.notFoundLabels.description).toBe('This item does not exist or has been deleted.')
	})
})
