/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A dashboard widget receives its translatable texts in the reader's language,
 * and the card title follows (translatable-widget-text-fields REQ-TWT-005).
 *
 * @spec openspec/changes/translatable-widget-text-fields/specs/translatable-widget-text-fields/spec.md#requirement-one-resolver-for-every-renderer-req-twt-005
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnDashboardPage from '../../src/components/CnDashboardPage/CnDashboardPage.vue'
import CnWidgetWrapper from '../../src/components/CnWidgetWrapper/CnWidgetWrapper.vue'
import { registerDashboardWidget } from '../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js'
import { WIDGET_READER_LANGUAGE } from '../../src/utils/widgetText.js'

import '../../src/components/CnWidgetGrid/registerDashboardWidgets.js'

const GridStub = { props: ['layout'], template: '<div><template v-for="item in layout" :key="item.id"><slot name="widget" :item="item" /></template></div>' }

const Probe = {
	name: 'TwtProbe',
	props: { content: { type: Object, default: () => ({}) } },
	template: '<p class="probe">{{ typeof content.heading === "string" ? content.heading : "MAP" }}|{{ content.url }}</p>',
}

registerDashboardWidget('twt-probe', { renderer: Probe, form: null, defaultContent: {}, translatable: ['heading'] })

/**
 * Mount a page with one probe widget for a reader.
 *
 * @param {object|null} reader The provided reader language.
 * @return {object} The wrapper.
 */
function mountPage(reader) {
	const widgets = [{
		id: 'w1',
		type: 'twt-probe',
		customTitle: { nl: 'Wachttijd KCC', en: 'KCC waiting time' },
		content: { heading: { nl: 'Welkom', en: 'Welcome' }, url: 'https://example.org' },
	}]
	return mount(CnDashboardPage, {
		props: { widgets, layout: [{ id: 1, widgetId: 'w1', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 2 }] },
		global: { provide: reader ? { [WIDGET_READER_LANGUAGE]: reader } : {}, stubs: { CnDashboardGrid: GridStub } },
	})
}

describe('CnDashboardPage reader language', () => {
	it('hands the widget plain strings in the reader language', async () => {
		const wrapper = mountPage({ language: 'en', primary: 'nl' })
		await flushPromises()
		expect(wrapper.find('.probe').text()).toBe('Welcome|https://example.org')
		expect(wrapper.findComponent(CnWidgetWrapper).props('title')).toBe('KCC waiting time')
	})

	it('falls back to the primary for a language the dashboard lacks', async () => {
		const wrapper = mountPage({ language: 'de', primary: 'nl' })
		await flushPromises()
		expect(wrapper.find('.probe').text()).toBe('Welkom|https://example.org')
	})

	it('never hands a map to the widget without a host language', async () => {
		const wrapper = mountPage(null)
		await flushPromises()
		expect(wrapper.find('.probe').text()).not.toContain('MAP')
	})
})

describe('CnWidgetWrapper title map', () => {
	it('resolves a language map title for the reader', () => {
		const wrapper = mount(CnWidgetWrapper, {
			props: { title: { nl: 'Wachttijd KCC', en: 'KCC waiting time' } },
			global: { provide: { [WIDGET_READER_LANGUAGE]: { language: 'en', primary: 'nl' } } },
		})
		expect(wrapper.text()).toContain('KCC waiting time')
	})
})
