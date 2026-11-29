/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * showcase-widget-looks: the LpDemo boards' counters draw the icon in a
 * 40px square left of the label and the number. In the board look
 * `content.iconPlacement: "start"` draws it there. A tile without a source
 * shows its fixed `content.staticValue` instead of a dash.
 *
 * @spec openspec/changes/showcase-widget-looks/specs/stat-tile-board-look/spec.md
 */

import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import CnStatWidget from '@/components/CnStatWidget/CnStatWidget.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: jest.fn((p) => `/nc${p}`) }))

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

/**
 * @param {object} content tile content
 * @param {boolean} isBoard board look on
 * @return {Promise<object>} wrapper
 */
async function tile(content, isBoard = true) {
	const w = mount(CnStatWidget, {
		propsData: { content: { label: 'Dienst · Vandaag', icon: 'AccountGroup', caption: 'bewoners', ...content } },
		stubs: { NcLoadingIcon: { template: '<span />' } },
		global: { provide: { cnWorkspaceContext: {}, ...(isBoard ? { cnLook: 'board' } : {}) } },
	})
	await flush()
	await flush()
	return w
}

const START = '[data-testid="cn-stat-widget-icon-start"]'

describe('CnStatWidget: iconPlacement start and a static value', () => {
	beforeEach(() => {
		jest.clearAllMocks()
	})

	it('draws the icon in a square before the body in the board look', async () => {
		const w = await tile({ iconPlacement: 'start', staticValue: 14 })
		const badge = w.find(START)
		expect(badge.exists()).toBe(true)
		expect(badge.classes()).toContain('cn-kpi-card__badge--start')
		expect(badge.element.nextElementSibling.classList.contains('cn-stat-widget__body')).toBe(true)
		expect(w.find('[data-testid="cn-stat-widget-glyph"]').exists()).toBe(false)
	})

	it('draws no square without the board look or without an icon', async () => {
		expect((await tile({ iconPlacement: 'start' }, false)).find(START).exists()).toBe(false)
		expect((await tile({ iconPlacement: 'start', icon: '' })).find(START).exists()).toBe(false)
	})

	it('shows the fixed value of a tile without a source, and asks nothing', async () => {
		const w = await tile({ staticValue: 14 })
		expect(w.find('.cn-stat-widget__value').text()).toBe('14')
		expect(axios.get).not.toHaveBeenCalled()
	})

	it('shows the dash when the fixed value is not a number', async () => {
		const w = await tile({ staticValue: 'veel' })
		expect(w.find('.cn-stat-widget__value').text()).toBe('—')
	})
})
