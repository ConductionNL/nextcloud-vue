/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `content.itemTitle` / `content.itemMeta`: item lines written from templates.
 *
 * @spec openspec/changes/nc-widget-item-templates/specs/nc-widget-item-templates/spec.md#requirement-a-nextcloud-widget-can-write-its-item-lines-from-templates
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnNcWidgetWidget from '@/components/CnNcWidgetWidget/CnNcWidgetWidget.vue'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))

function secondsAt(daysBack, hours, minutes) {
	const d = new Date()
	d.setDate(d.getDate() - daysBack)
	d.setHours(hours, minutes, 0, 0)
	return String(Math.floor(d.getTime() / 1000))
}

const ITEMS = [
	{ title: 'Daphne Kroes', subtitle: 'aanvulling ID-kopie', link: '/m/1', sinceId: secondsAt(0, 0, 1) },
	{ title: 'Ruud Hofstede', subtitle: 'planning december', link: '/m/2', sinceId: secondsAt(1, 10, 0) },
	{ title: 'Mijn KVK', subtitle: '', link: '/m/3', sinceId: 'cursor-abc' },
]

async function mountWidget(content) {
	axios.get.mockResolvedValue({ data: { ocs: { data: { 'mail-unread': ITEMS } } } })
	const w = mount(CnNcWidgetWidget, { props: { content: { widgetId: 'mail-unread', displayMode: 'vertical', ...content } } })
	await flushPromises()
	return w
}

describe('CnNcWidgetWidget item templates', () => {
	beforeEach(() => {
		axios.get.mockReset()
		delete window.OCA
	})

	it('writes the title and meta lines from the templates', async () => {
		const w = await mountWidget({ itemTitle: ['{title}: {subtitle}', '{title}'], itemMeta: '{since|relative:time-today}' })
		const rows = w.findAll('.cn-nc-widget-widget__item')
		expect(rows).toHaveLength(3)
		expect(rows[0].find('.cn-nc-widget-widget__item-title').text()).toBe('Daphne Kroes: aanvulling ID-kopie')
		expect(rows[0].find('.cn-nc-widget-widget__item-subtitle').text()).toMatch(/^today, 00.01$/)
		expect(rows[1].find('.cn-nc-widget-widget__item-subtitle').text()).toBe('yesterday')
	})

	it('falls back to the next template and leaves out a meta line that does not fill', async () => {
		const w = await mountWidget({ itemTitle: ['{title}: {subtitle}', '{title}'], itemMeta: '{since|relative:time-today}' })
		const row = w.findAll('.cn-nc-widget-widget__item')[2]
		expect(row.find('.cn-nc-widget-widget__item-title').text()).toBe('Mijn KVK')
		expect(row.find('.cn-nc-widget-widget__item-subtitle').exists()).toBe(false)
	})

	it('takes the API list even when a native callback is registered', async () => {
		const callback = jest.fn()
		window.OCA = { Dashboard: { widgets: { 'mail-unread': callback }, getWidget: () => callback } }
		await mountWidget({ itemMeta: '{since|ago}' })
		expect(callback).not.toHaveBeenCalled()
		expect(axios.get).toHaveBeenCalled()
	})

	it('keeps title and subtitle without the options', async () => {
		const w = await mountWidget({ limit: 3 })
		const row = w.findAll('.cn-nc-widget-widget__item')[0]
		expect(row.find('.cn-nc-widget-widget__item-title').text()).toBe('Daphne Kroes')
		expect(row.find('.cn-nc-widget-widget__item-subtitle').text()).toBe('aanvulling ID-kopie')
	})
})
