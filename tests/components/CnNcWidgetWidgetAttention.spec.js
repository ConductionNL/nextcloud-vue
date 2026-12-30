/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A Nextcloud widget with `attentionWhen: true` tells its card it needs
 * action while it shows an item (an unread mail), and says nothing without it.
 *
 * @spec openspec/specs/nc-widget/spec.md#requirement-a-nextcloud-widget-can-say-it-needs-action
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnNcWidgetWidget from '@/components/CnNcWidgetWidget/CnNcWidgetWidget.vue'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))

function answer(items) {
	axios.get.mockResolvedValue({ status: 200, data: { ocs: { data: { 'mail-unread': { items } } } } })
}

const MAIL = [{ id: '1', title: 'Offerte', link: '/apps/mail/1' }]

describe('CnNcWidgetWidget attention', () => {
	afterEach(() => {
		delete global.window.OCA
		axios.get.mockReset()
	})

	it('needs action while an item shows', async () => {
		answer(MAIL)
		const w = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'mail-unread', limit: 4, attentionWhen: true } } })
		await flushPromises()
		const headers = w.emitted('header') || []
		expect(headers[headers.length - 1][0]).toEqual({ attention: true })
	})

	it('needs no action with nothing to show', async () => {
		answer([])
		const w = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'mail-unread', limit: 4, attentionWhen: true } } })
		await flushPromises()
		const headers = w.emitted('header') || []
		expect(headers.length).toBeGreaterThan(0)
		expect(headers[headers.length - 1][0]).toEqual({ attention: false })
	})

	it('says nothing without attentionWhen', async () => {
		answer(MAIL)
		const w = mount(CnNcWidgetWidget, { propsData: { content: { widgetId: 'mail-unread', limit: 4 } } })
		await flushPromises()
		expect(w.emitted('header')).toBeUndefined()
	})
})
