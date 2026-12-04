/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * CnCellRenderer: an `avatar` cell with `widgetProps.picture: false` shows the name alone.
 *
 * @spec openspec/changes/avatar-cell-name-only/specs/avatar-cell-name-only/spec.md#requirement-an-avatar-cell-can-show-the-name-alone
 */

jest.mock('@nextcloud/l10n', () => ({
	translate: (app, text) => text,
	getCanonicalLocale: () => 'en-GB',
}))

jest.mock('../../src/utils/userAutocomplete.js', () => ({
	resolveNextcloudUser: jest.fn(async (uid) => ({ id: uid, label: { pieter: 'Pieter Jansen' }[uid] || uid })),
}))

const { mount, flushPromises } = require('@vue/test-utils')
const CnCellRenderer = require('../../src/components/CnCellRenderer/CnCellRenderer.vue').default
const { clearUserDisplayNames } = require('../../src/utils/userDisplayName.js')

describe('CnCellRenderer avatar widget without a picture', () => {
	beforeEach(() => clearUserDisplayNames())

	it('shows the user\'s display name without picture or initials', async () => {
		const wrapper = mount(CnCellRenderer, {
			propsData: { value: 'pieter', widget: 'avatar', widgetProps: { user: true, picture: false } },
		})
		await flushPromises()
		expect(wrapper.find('.cn-cell-renderer__avatar-name').text()).toBe('Pieter Jansen')
		expect(wrapper.find('.cn-cell-renderer__avatar-picture').exists()).toBe(false)
		expect(wrapper.find('.cn-cell-renderer__avatar-initials').exists()).toBe(false)
	})

	it('shows a free name without initials', () => {
		const wrapper = mount(CnCellRenderer, {
			propsData: { value: 'Iris Brouwer', widget: 'avatar', widgetProps: { picture: false } },
		})
		expect(wrapper.find('.cn-cell-renderer__avatar-name').text()).toBe('Iris Brouwer')
		expect(wrapper.find('.cn-cell-renderer__avatar-initials').exists()).toBe(false)
	})

	it('keeps the initials by default', () => {
		const wrapper = mount(CnCellRenderer, {
			propsData: { value: 'Iris Brouwer', widget: 'avatar' },
		})
		expect(wrapper.find('.cn-cell-renderer__avatar-initials').text()).toBe('IB')
	})
})
