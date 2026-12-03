/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `content.itemSort: 'newest'`: items newest first by their numeric sinceId.
 *
 * @spec openspec/changes/nc-widget-item-sort/specs/nc-widget-item-sort/spec.md#requirement-a-nextcloud-widget-can-list-its-items-newest-first
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnNcWidgetWidget from '@/components/CnNcWidgetWidget/CnNcWidgetWidget.vue'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))

const now = Math.floor(Date.now() / 1000)
const ITEMS = [
	{ title: 'Mijn KVK', link: '/m/3', sinceId: String(now - 2 * 86400) },
	{ title: 'Zonder tijd', link: '/m/4', sinceId: 'cursor' },
	{ title: 'Ruud Hofstede', link: '/m/2', sinceId: String(now - 86400) },
	{ title: 'Daphne Kroes', link: '/m/1', sinceId: String(now - 60) },
]

async function titles(content) {
	axios.get.mockResolvedValue({ data: { ocs: { data: { 'mail-unread': ITEMS } } } })
	const w = mount(CnNcWidgetWidget, { props: { content: { widgetId: 'mail-unread', displayMode: 'vertical', ...content } } })
	await flushPromises()
	return w.findAll('.cn-nc-widget-widget__item-title').map((el) => el.text())
}

describe('CnNcWidgetWidget itemSort', () => {
	beforeEach(() => {
		axios.get.mockReset()
		delete window.OCA
	})

	it('lists newest first, items without a moment last, before the limit', async () => {
		expect(await titles({ itemSort: 'newest' })).toEqual(['Daphne Kroes', 'Ruud Hofstede', 'Mijn KVK', 'Zonder tijd'])
		expect(await titles({ itemSort: 'newest', limit: 2 })).toEqual(['Daphne Kroes', 'Ruud Hofstede'])
	})

	it('keeps the received order without the option', async () => {
		expect(await titles({ limit: 4 })).toEqual(['Mijn KVK', 'Zonder tijd', 'Ruud Hofstede', 'Daphne Kroes'])
	})
})
