/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `captionFormat` writes the caption's own count like the tile's number: the
 * overdue part of an open-invoices tile reads as money, in the figure and in
 * the `{count}` token, and stays a plain number without the option.
 *
 * @spec openspec/specs/stat-widget/spec.md#requirement-a-caption-count-can-be-written-as-an-amount
 */
import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import CnStatWidget from '../../src/components/CnStatWidget/CnStatWidget.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: jest.fn((p, params = {}) => `/nc${p.replace(/\{(\w+)\}/g, (m, k) => params[k])}`) }))

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const stubs = { NcLoadingIcon: { name: 'NcLoadingIcon', template: '<span class="loading" />' } }
const CAPTION = '[data-testid="cn-stat-widget-caption"]'
const FIGURE = '[data-testid="cn-stat-widget-figure"]'
const COUNT = '.cn-stat-widget__figure-count'

const base = {
	label: 'Open invoices',
	variant: 'success',
	format: { style: 'currency', currency: 'EUR' },
	source: { register: 'shillinq', schema: 'ARInvoice', metric: 'sum', field: 'grossAmount', filter: { state: 'issued' } },
	caption: 'overdue',
	captionFigure: true,
	captionFormat: { style: 'currency', currency: 'EUR' },
	captionSource: { schema: 'ARInvoiceOverdue', metric: 'sum', field: 'grossAmount', filter: { state: 'overdue' } },
	captionVariantWhen: [{ op: 'gt', value: 0, variant: 'error' }],
}

async function mountTile(content, overdue) {
	axios.get.mockImplementation(async (url) => {
		if (url.includes('ARInvoiceOverdue')) {
			return { data: { value: overdue } }
		}
		return { data: { value: 12400 } }
	})
	const wrapper = mount(CnStatWidget, { propsData: { content }, stubs, provide: { cnWorkspaceContext: {} } })
	await flush()
	await flush()
	await flush()
	return wrapper
}

describe('CnStatWidget: the caption count written as an amount', () => {
	beforeEach(() => jest.clearAllMocks())

	it('writes the overdue figure as money, in the caption colour, beside the total', async () => {
		const w = await mountTile(base, 3100)
		const total = w.find('.cn-stat-widget__value').text()
		expect(total).toMatch(/12\D?400/)
		const figure = w.find(FIGURE)
		expect(figure.find(COUNT).text()).toMatch(/^€\s?3\D?100(\D00)?$/)
		expect(figure.classes()).toContain('cn-kpi-card__label--error')
		expect(w.find('[data-testid="cn-stat-widget-sr-text"]').text()).toMatch(/of which €\s?3\D?100/)
	})

	it('shows no second figure when nothing is overdue', async () => {
		const w = await mountTile(base, 0)
		expect(w.find(FIGURE).exists()).toBe(false)
	})

	it('writes the {count} token as money too when the caption keeps the count', async () => {
		const { captionFigure, ...inline } = base
		const w = await mountTile({ ...inline, caption: '{count} overdue' }, 3100)
		expect(w.find(FIGURE).exists()).toBe(false)
		expect(w.find(CAPTION).text()).toMatch(/^€\s?3\D?100(\D00)? overdue$/)
	})

	it('keeps a plain number without captionFormat', async () => {
		const { captionFormat, ...plain } = base
		const w = await mountTile(plain, 3100)
		expect(w.find(FIGURE).find(COUNT).text()).toMatch(/^3\D?100$/)
	})
})
