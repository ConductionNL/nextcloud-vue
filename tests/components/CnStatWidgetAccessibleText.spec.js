/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A stat tile whose headline the eye reads with a slash ("68 / 8", "32 / 40",
 * "0.0 / 40.0") reads to a screen reader as one plain sentence: the slash and
 * the drawn pieces are hidden from it, and a visually hidden sentence says
 * "68, of which 8", "32 of 40" or "0, 40 left", without stray punctuation.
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

/**
 * The text assistive technology reads: the text content without any
 * aria-hidden subtree, with whitespace collapsed.
 *
 * @param {Element} el The element to read.
 * @return {string}
 */
function accessibleText(el) {
	const parts = []
	const walk = (node) => {
		if (node.nodeType === 3) {
			parts.push(node.textContent)
			return
		}
		if (node.nodeType !== 1 || node.getAttribute('aria-hidden') === 'true') {
			return
		}
		node.childNodes.forEach(walk)
	}
	walk(el)
	return parts.join(' ').replace(/\s+/g, ' ').replace(/\s+([,.])/g, '$1').trim()
}

async function mountTile(content, values) {
	axios.get.mockImplementation(async (url) => {
		const hit = Object.keys(values).find((key) => url.includes(`/${key}`))
		return { data: { value: values[hit ?? 'default'] } }
	})
	const wrapper = mount(CnStatWidget, { propsData: { content }, stubs, provide: { cnWorkspaceContext: {} } })
	await flush()
	await flush()
	await flush()
	return wrapper
}

const row = (w) => w.find('.cn-stat-widget__value-row').element

describe('CnStatWidget: one accessible sentence per headline', () => {
	beforeEach(() => jest.clearAllMocks())

	it('captionFigure: reads "68, of which 8 met een storing", without the slash', async () => {
		const w = await mountTile({
			label: 'Omgevingen',
			source: { register: 'stackiq', schema: 'environment', filter: { status: 'active' } },
			caption: '{count} met een storing',
			captionFigure: true,
			captionSource: { schema: 'environmentCheck', filter: { state: 'failed' } },
		}, { environmentCheck: 8, default: 68 })
		expect(w.find('[data-testid="cn-stat-widget-sr-text"]').text()).toBe('68, of which 8')
		expect(accessibleText(row(w))).toBe('68, of which 8 met een storing')
		// The drawn pieces stay for the eye, hidden from the screen reader.
		expect(w.find('[data-testid="cn-stat-widget-figure"]').attributes('aria-hidden')).toBe('true')
		expect(w.find('.cn-stat-widget__value').attributes('aria-hidden')).toBe('true')
		expect(w.find('.cn-stat-widget__figure-slash').text()).toBe('/')
	})

	it('limitStyle remaining: reads "0, 40 left", not "0 / 40"', async () => {
		const w = await mountTile({
			label: 'Booked this week',
			source: { register: 'humaniq', schema: 'TimeEntry', metric: 'sum', field: 'hours' },
			limitSource: { schema: 'EmploymentContract', metric: 'sum', field: 'hoursPerWeek' },
			limitStyle: 'remaining',
		}, { EmploymentContract: 40, default: 0 })
		expect(w.find('[data-testid="cn-stat-widget-limit"]').attributes('aria-hidden')).toBe('true')
		expect(accessibleText(row(w))).toBe('0, 40 left')
		expect(accessibleText(row(w))).not.toContain('/')
	})

	it('a plain limit reads "32 of 40"', async () => {
		const w = await mountTile({
			label: 'Seats',
			source: { register: 'r', schema: 'seat' },
			limit: 40,
		}, { default: 32 })
		expect(accessibleText(row(w))).toBe('32 of 40')
	})

	it('a plain caption reads as itself, with no hidden sentence', async () => {
		const w = await mountTile({
			label: 'Klanttickets',
			source: { register: 'r', schema: 'ticket' },
			caption: '{count} over tijd',
			captionSource: { schema: 'ticketLate' },
		}, { ticketLate: 3, default: 12 })
		expect(w.find('[data-testid="cn-stat-widget-sr-text"]').exists()).toBe(false)
		expect(w.find('.cn-stat-widget__value').attributes('aria-hidden')).toBeUndefined()
		expect(accessibleText(row(w))).toBe('12 3 over tijd')
	})
})
