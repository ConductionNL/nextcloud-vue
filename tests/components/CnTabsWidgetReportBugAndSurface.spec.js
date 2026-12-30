/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * dossiq#6339: a tab strip can drop Report a bug alone (`showReportBug: false`,
 * from `content.showReportBug`) and keep its menu; and a help link opened from a
 * stacked tab names the tab, not the first card of the stack.
 */
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnTabsWidget from '../../src/components/CnTabsWidget/CnTabsWidget.vue'

import '../../src/components/CnWidgetGrid/registerDashboardWidgets.js'

const WIDGETS = [
	{ id: 'case-type-statuses', type: 'object-table', title: 'Statuses', content: {} },
	{ id: 'case-type-rules-summary', type: 'object-table', title: 'Rules', content: {} },
]
const STUBS = { CnDetailWidgetHost: { template: '<div class="host" />' } }

describe('CnTabsWidget help links', () => {
	it('keeps Report a bug by default', async () => {
		const w = mount(CnTabsWidget, { props: { content: { tabs: [{ widgetId: 'case-type-statuses', label: 'Statuses' }] }, availableWidgets: WIDGETS }, global: { stubs: STUBS } })
		await nextTick()
		expect(w.findComponent({ name: 'CnActionsMenu' }).props('showReportBug')).toBe(true)
	})

	it('drops Report a bug alone with showReportBug false', async () => {
		const w = mount(CnTabsWidget, { props: { content: { tabs: [{ widgetId: 'case-type-statuses', label: 'Statuses' }] }, availableWidgets: WIDGETS, showReportBug: false }, global: { stubs: STUBS } })
		await nextTick()
		const menu = w.findComponent({ name: 'CnActionsMenu' })
		expect(menu.exists()).toBe(true)
		expect(menu.props('showReportBug')).toBe(false)
	})

	it('names a stacked tab, not its first widget', async () => {
		const w = mount(CnTabsWidget, { props: { content: { tabs: [{ widgetIds: ['case-type-statuses', 'case-type-rules-summary'], label: 'Overview' }] }, availableWidgets: WIDGETS }, global: { stubs: STUBS } })
		await nextTick()
		expect(w.findComponent({ name: 'CnActionsMenu' }).props('surface')).toBe('tab:Overview')
	})

	it('names the widget of a single-widget tab as before', async () => {
		const w = mount(CnTabsWidget, { props: { content: { tabs: [{ widgetId: 'case-type-statuses', label: 'Statuses' }] }, availableWidgets: WIDGETS }, global: { stubs: STUBS } })
		await nextTick()
		expect(w.findComponent({ name: 'CnActionsMenu' }).props('surface')).toBe('widget:case-type-statuses')
	})
})
