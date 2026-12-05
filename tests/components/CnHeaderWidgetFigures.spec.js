/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `content.figures` draws stat tiles at the right of the greeting band: each
 * entry is a stat widget's content, stacked (value above caption) unless it
 * names its own layout. Without the key nothing renders there.
 *
 * @spec openspec/changes/header-widget-figures/specs/dashboard-page/spec.md#requirement-a-greeting-band-carries-figures
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnHeaderWidget from '../../src/components/CnHeaderWidget/CnHeaderWidget.vue'
import CnStatWidget from '../../src/components/CnStatWidget/CnStatWidget.vue'

const FIGURES = '[data-testid="cn-header-widget-figures"]'

function mountWidget(content) {
	return mount(CnHeaderWidget, {
		propsData: { content },
		global: { mocks: { $route: { name: 'Start' } } },
	})
}

describe('CnHeaderWidget — figures', () => {
	it('renders no figures row without figures', () => {
		const wrapper = mountWidget({ greeting: true })
		expect(wrapper.find(FIGURES).exists()).toBe(false)
		expect(wrapper.classes()).not.toContain('cn-header-widget--with-figures')
	})

	it('draws one stacked stat tile per figure, value above caption', async () => {
		const wrapper = mountWidget({
			greeting: true,
			figures: [
				{ staticValue: 7, caption: 'zaken op mijn naam', link: '/apps/dossiq/' },
				{ staticValue: 2, caption: 'termijnen deze week' },
				null,
				'not a figure',
			],
		})
		expect(wrapper.classes()).toContain('cn-header-widget--with-figures')
		await flushPromises()
		const tiles = wrapper.findAllComponents(CnStatWidget)
		expect(tiles).toHaveLength(2)
		expect(tiles[0].props('content')).toMatchObject({ layout: 'stacked', staticValue: 7, caption: 'zaken op mijn naam' })
		expect(tiles[0].classes()).toContain('cn-kpi-card--stacked')
		expect(tiles[0].classes()).toContain('cn-header-widget__figure')
		expect(tiles[0].text()).toContain('zaken op mijn naam')
	})

	it('keeps a layout the figure names itself', async () => {
		const wrapper = mountWidget({ greeting: true, figures: [{ staticValue: 3, caption: 'vragen', layout: 'horizontal' }] })
		await flushPromises()
		expect(wrapper.findComponent(CnStatWidget).props('content').layout).toBe('horizontal')
	})
})
