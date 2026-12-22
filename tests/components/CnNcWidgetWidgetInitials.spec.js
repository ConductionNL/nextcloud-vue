/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `content.itemIcon: 'initials'`: each row shows the initials of its title in a
 * tile instead of the item's icon or avatar image.
 *
 * @spec openspec/changes/nc-widget-initials-icons/specs/nc-widget-initials-icons/spec.md#requirement-a-nextcloud-widget-can-draw-initials-instead-of-item-icons
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnNcWidgetWidget from '@/components/CnNcWidgetWidget/CnNcWidgetWidget.vue'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))

const ITEMS = [
	{ title: 'Marieke Jansen', subtitle: 'Ontwerpadvies', iconUrl: '/avatar/mj', link: '/m/1', sinceId: 1 },
	{ title: 'Communicatie', subtitle: 'Nieuwsbrief', iconUrl: '/avatar/co', overlayIconUrl: '/o.svg', link: '/m/2', sinceId: 2 },
]

async function mountWidget(content) {
	axios.get.mockResolvedValue({ data: { ocs: { data: { 'mail-unread': ITEMS } } } })
	const w = mount(CnNcWidgetWidget, { props: { content: { widgetId: 'mail-unread', displayMode: 'vertical', ...content } } })
	await flushPromises()
	return w
}

describe('CnNcWidgetWidget itemIcon initials', () => {
	beforeEach(() => {
		axios.get.mockReset()
		delete window.OCA
	})

	it('draws the initials of each title instead of the icon', async () => {
		const w = await mountWidget({ itemIcon: 'initials' })
		const tiles = w.findAll('[data-testid="nc-widget-item-initials"]')
		expect(tiles.map((tile) => tile.text())).toEqual(['MJ', 'CO'])
		expect(w.findAll('img.cn-nc-widget-widget__item-icon')).toHaveLength(0)
	})

	it('takes the API list even when a native callback is registered', async () => {
		const callback = jest.fn()
		window.OCA = { Dashboard: { widgets: { 'mail-unread': callback }, getWidget: () => callback } }
		const w = await mountWidget({ itemIcon: 'initials' })
		expect(callback).not.toHaveBeenCalled()
		expect(w.findAll('[data-testid="nc-widget-item-initials"]')).toHaveLength(2)
	})

	it('keeps the icons without the option', async () => {
		const w = await mountWidget({})
		expect(w.findAll('[data-testid="nc-widget-item-initials"]')).toHaveLength(0)
		expect(w.findAll('img.cn-nc-widget-widget__item-icon')).toHaveLength(2)
	})
})
