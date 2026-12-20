/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `captionFigure: true` draws the caption's own count as a second, smaller
 * figure after the tile's number, in the caption's colour, and leaves
 * `{count}` out of the caption text.
 *
 * @spec openspec/specs/stat-widget/spec.md#requirement-a-caption-count-can-stand-as-a-second-figure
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
	label: 'Omgevingen',
	variant: 'success',
	source: { register: 'stackiq', schema: 'environment', filter: { status: 'active' } },
	caption: '{count} met een storing',
	captionFigure: true,
	captionSource: { schema: 'environmentCheck', filter: { state: 'failed' } },
	captionVariantWhen: [{ op: 'gt', value: 0, variant: 'error' }],
}

async function mountTile(content, faults) {
	axios.get.mockImplementation(async (url) => {
		if (url.includes('environmentCheck')) {
			if (faults instanceof Error) {
				throw faults
			}
			return { data: { value: faults } }
		}
		return { data: { value: 3 } }
	})
	const wrapper = mount(CnStatWidget, { propsData: { content }, stubs, provide: { cnWorkspaceContext: {} } })
	await flush()
	await flush()
	await flush()
	return wrapper
}

describe('CnStatWidget: the caption count as a second figure', () => {
	beforeEach(() => jest.clearAllMocks())

	it('draws the count after the number in the caption colour, and drops {count} from the caption', async () => {
		const w = await mountTile(base, 1)
		expect(w.find('.cn-stat-widget__value').text()).toBe('3')
		const figure = w.find(FIGURE)
		expect(figure.find(COUNT).text()).toBe('1')
		// Read as "3 / 1": the slash is drawn for the eye, a screen reader
		// hears "3, of which 1" instead.
		expect(figure.find('.cn-stat-widget__figure-slash').text()).toBe('/')
		expect(figure.find('.cn-stat-widget__figure-slash').attributes('aria-hidden')).toBe('true')
		expect(figure.find('.cn-stat-widget__sr-only').text()).toBe(', of which')
		expect(figure.classes()).toContain('cn-kpi-card__label--error')
		expect(w.find('.cn-stat-widget__value-row').classes()).toContain('cn-stat-widget__value-row--figure')
		// The figure is in the number's row, after the number.
		const row = w.find('.cn-stat-widget__value-row').element
		expect(row.contains(figure.element)).toBe(true)
		expect(w.find(CAPTION).text()).toBe('met een storing')
	})

	it('writes the figure in the reader\'s locale', async () => {
		const w = await mountTile(base, 1234)
		expect(w.find(FIGURE).find(COUNT).text()).toMatch(/^1\D?234$/)
	})

	it('shows no figure at zero; the caption is left out as before', async () => {
		const w = await mountTile(base, 0)
		expect(w.find(FIGURE).exists()).toBe(false)
		expect(w.find(CAPTION).exists()).toBe(false)
		expect(w.find('.cn-stat-widget__value-row').classes()).not.toContain('cn-stat-widget__value-row--figure')
	})

	it('shows no figure when the count cannot be read; the tile keeps its number', async () => {
		const w = await mountTile(base, new Error('boom'))
		expect(w.find('.cn-stat-widget__value').text()).toBe('3')
		expect(w.find(FIGURE).exists()).toBe(false)
	})

	it('without captionFigure the count stays in the caption text', async () => {
		const { captionFigure, ...plain } = base
		const w = await mountTile(plain, 1)
		expect(w.find(FIGURE).exists()).toBe(false)
		expect(w.find(CAPTION).text()).toBe('1 met een storing')
	})
})
