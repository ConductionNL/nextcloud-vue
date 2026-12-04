/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `content.itemLayout: 'marked'`: rows are a bar, a title and a meta line,
 * without icons or thumbnails.
 *
 * @spec openspec/changes/nc-widget-marked-rows/specs/nc-widget-marked-rows/spec.md#requirement-a-nextcloud-widget-can-draw-its-items-as-marked-rows
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnNcWidgetWidget from '@/components/CnNcWidgetWidget/CnNcWidgetWidget.vue'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))

const ITEMS = [
	{ title: 'Inschrijfformulier.pdf', subtitle: 'Dossiq', iconUrl: '/core/preview?fileId=1', link: '/f/1', sinceId: 1 },
	{ title: 'Werkinstructie.docx', subtitle: 'Handelsregister', iconUrl: '/core/preview?fileId=2', overlayIconUrl: '/o.svg', link: '/f/2', sinceId: 2 },
]

async function mountWidget(content) {
	axios.get.mockResolvedValue({ data: { ocs: { data: { recommendations: ITEMS } } } })
	const w = mount(CnNcWidgetWidget, { props: { content: { widgetId: 'recommendations', displayMode: 'vertical', ...content } } })
	await flushPromises()
	return w
}

describe('CnNcWidgetWidget itemLayout marked', () => {
	beforeEach(() => {
		axios.get.mockReset()
		delete window.OCA
	})

	it('draws a bar per row and no icon or overlay', async () => {
		const w = await mountWidget({ itemLayout: 'marked' })
		const rows = w.findAll('.cn-nc-widget-widget__item')
		expect(rows).toHaveLength(2)
		rows.forEach((row) => {
			expect(row.classes()).toContain('cn-nc-widget-widget__item--marked')
			expect(row.findAll('[data-testid="nc-widget-item-mark"]')).toHaveLength(1)
			expect(row.findAll('img')).toHaveLength(0)
		})
		expect(w.find('.cn-nc-widget-widget__item-subtitle').text()).toBe('Dossiq')
	})

	it('takes the API list even when a native callback is registered', async () => {
		const callback = jest.fn()
		window.OCA = { Dashboard: { widgets: { recommendations: callback }, getWidget: () => callback } }
		const w = await mountWidget({ itemLayout: 'marked' })
		expect(callback).not.toHaveBeenCalled()
		expect(axios.get).toHaveBeenCalled()
		expect(w.findAll('.cn-nc-widget-widget__item')).toHaveLength(2)
	})

	it('keeps icons and draws no bar without the option', async () => {
		const w = await mountWidget({})
		expect(w.findAll('[data-testid="nc-widget-item-mark"]')).toHaveLength(0)
		expect(w.findAll('.cn-nc-widget-widget__item--marked')).toHaveLength(0)
		expect(w.findAll('img.cn-nc-widget-widget__item-icon')).toHaveLength(2)
	})
})
