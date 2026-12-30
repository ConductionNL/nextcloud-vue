/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A tab with `bleed: true` is a fill tab whose component may use the whole
 * content area: the strip gives up its own padding while that tab is open.
 *
 * @spec openspec/changes/page-shell-custom-widget/specs/page-shell/spec.md#requirement-a-tool-or-tab-can-bleed-to-the-full-content-area
 */
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnTabsWidget from '../../src/components/CnTabsWidget/CnTabsWidget.vue'

const LessonPlayer = { name: 'LessonPlayer', template: '<div class="lesson-player" />' }

/**
 * @param {Array} tabs The `content.tabs`.
 * @return {object} The wrapper.
 */
function mountTabs(tabs) {
	return mount(CnTabsWidget, {
		props: {
			content: { tabs },
			availableWidgets: [{ id: 'w-notes', type: 'text', title: 'Notes' }],
			objectId: '7',
			objectData: { id: '7' },
			cnRegistry: { LessonPlayer },
		},
		global: {
			mocks: { $route: { name: 'lesson', params: { id: '7' }, query: {} } },
			stubs: { CnWidgetRenderer: true, CnDetailWidgetHost: { name: 'CnDetailWidgetHost', props: ['widget', 'chrome'], template: '<div class="host" />' } },
		},
	})
}

describe('CnTabsWidget bleed tab', () => {
	const tabs = [
		{ id: 'play', label: 'Play', widget: 'LessonPlayer', bleed: true },
		{ id: 'notes', widgetId: 'w-notes', label: 'Notes' },
	]

	it('treats a bleeding tab as a fill tab', () => {
		const [play, notes] = mountTabs(tabs).vm.resolvedTabs
		expect(play.fill).toBe(true)
		expect(play.bleed).toBe(true)
		expect(notes.bleed).toBe(false)
	})

	it('drops the strip padding while the bleeding tab is open, and only then', async () => {
		const w = mountTabs(tabs)
		await nextTick()
		expect(w.classes()).toContain('cn-tabs-widget--bleed')
		expect(w.find('.cn-tabs-widget__fill--bleed').exists()).toBe(true)

		w.vm.onTabChange(1)
		await nextTick()
		expect(w.classes()).not.toContain('cn-tabs-widget--bleed')
	})
})
