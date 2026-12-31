/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A real click on a tab asks the leave guard before the strip moves, and a
 * refusal keeps the strip on the dirty tab.
 *
 * @spec openspec/changes/page-shell-custom-widget/specs/page-shell/spec.md#requirement-a-dirty-component-is-guarded-on-leave
 */
import { mount } from '@vue/test-utils'
import CnTabsWidget from '../../src/components/CnTabsWidget/CnTabsWidget.vue'

const Editor = { name: 'Editor', template: '<div class="editor" />' }

/**
 * @param {Function} guard The injected `cnLeaveGuard`.
 * @return {object} The wrapper.
 */
function mountTabs(guard) {
	return mount(CnTabsWidget, {
		attachTo: document.body,
		props: {
			content: {
				tabs: [
					{ id: 'edit', label: 'Edit', widget: 'Editor', fill: true },
					{ id: 'notes', widgetId: 'w-notes', label: 'Notes' },
				],
			},
			availableWidgets: [{ id: 'w-notes', type: 'text', title: 'Notes' }],
			objectId: '3',
			objectData: { id: '3' },
			cnRegistry: { Editor },
		},
		global: {
			mocks: { $route: { name: 'thing', params: { id: '3' }, query: {} } },
			stubs: { CnWidgetRenderer: true, CnDetailWidgetHost: true },
			provide: { cnLeaveGuard: guard },
		},
	})
}

/**
 * @param {object} w The wrapper.
 * @return {Array} The tab buttons.
 */
function tabButtons(w) {
	return w.findAll('[role="tab"]')
}

describe('CnTabsWidget click guard', () => {
	it('keeps the strip on a dirty tab when a click is refused', async () => {
		const guard = jest.fn().mockResolvedValue(false)
		const w = mountTabs(guard)
		await w.vm.$nextTick()
		w.vm.onTabDirty('edit', true)

		await tabButtons(w)[1].trigger('click')
		await new Promise((resolve) => setTimeout(resolve, 0))

		expect(guard).toHaveBeenCalledWith({ tabId: 'edit' })
		expect(w.vm.activeTab.id).toBe('edit')
		expect(tabButtons(w)[0].attributes('aria-selected')).toBe('true')
		expect(tabButtons(w)[1].attributes('aria-selected')).toBe('false')
		w.unmount()
	})

	it('opens the tab when the click is allowed', async () => {
		const guard = jest.fn().mockResolvedValue(true)
		const w = mountTabs(guard)
		await w.vm.$nextTick()
		w.vm.onTabDirty('edit', true)

		await tabButtons(w)[1].trigger('click')
		await new Promise((resolve) => setTimeout(resolve, 0))

		expect(w.vm.activeTab.id).toBe('notes')
		expect(tabButtons(w)[1].attributes('aria-selected')).toBe('true')
		w.unmount()
	})

	it('does not ask when the tab is clean', async () => {
		const guard = jest.fn().mockResolvedValue(false)
		const w = mountTabs(guard)
		await w.vm.$nextTick()

		await tabButtons(w)[1].trigger('click')
		await new Promise((resolve) => setTimeout(resolve, 0))

		expect(guard).not.toHaveBeenCalled()
		expect(w.vm.activeTab.id).toBe('notes')
		w.unmount()
	})
})
