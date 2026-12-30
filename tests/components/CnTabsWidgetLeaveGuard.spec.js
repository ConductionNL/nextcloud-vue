/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Leaving a tab whose component reported `dirty` asks the page's
 * unsaved-changes guard first.
 *
 * @spec openspec/changes/page-shell-custom-widget/specs/page-shell/spec.md#requirement-a-dirty-component-is-guarded-on-leave
 */
import { mount } from '@vue/test-utils'
import CnTabsWidget from '../../src/components/CnTabsWidget/CnTabsWidget.vue'

const Editor = { name: 'Editor', template: '<div class="editor" />' }

/**
 * @param {Function|null} guard The injected `cnLeaveGuard`.
 * @return {object} The wrapper.
 */
function mountTabs(guard) {
	return mount(CnTabsWidget, {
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

describe('CnTabsWidget leave guard', () => {
	it('stays on a dirty tab when the guard refuses', async () => {
		const guard = jest.fn().mockResolvedValue(false)
		const w = mountTabs(guard)
		w.vm.onTabDirty('edit', true)

		await w.vm.onTabChange(1)

		expect(guard).toHaveBeenCalledWith({ tabId: 'edit' })
		expect(w.vm.activeTab.id).toBe('edit')
	})

	it('leaves a dirty tab when the guard allows, and forgets it was dirty', async () => {
		const guard = jest.fn().mockResolvedValue(true)
		const w = mountTabs(guard)
		w.vm.onTabDirty('edit', true)

		await w.vm.onTabChange(1)

		expect(w.vm.activeTab.id).toBe('notes')
		expect(w.vm.dirtyTabs).toEqual({})
	})

	it('does not ask for a clean tab', async () => {
		const guard = jest.fn().mockResolvedValue(false)
		const w = mountTabs(guard)
		w.vm.onTabDirty('edit', true)
		w.vm.onTabDirty('edit', false)

		await w.vm.onTabChange(1)

		expect(guard).not.toHaveBeenCalled()
		expect(w.vm.activeTab.id).toBe('notes')
	})

	it('switches without a guard, as before', async () => {
		const w = mountTabs(null)
		w.vm.onTabDirty('edit', true)

		await w.vm.onTabChange(1)

		expect(w.vm.activeTab.id).toBe('notes')
	})

	it('hears dirty from the registered component through the host', async () => {
		const Dirtying = { name: 'Dirtying', emits: ['dirty'], template: '<button class="dirtying" @click="$emit(\'dirty\', true)" />' }
		const w = mount(CnTabsWidget, {
			props: {
				content: { tabs: [{ id: 'edit', label: 'Edit', widget: 'Dirtying', fill: true }] },
				availableWidgets: [],
				objectId: '3',
				objectData: { id: '3' },
				cnRegistry: { Dirtying },
			},
			global: {
				mocks: { $route: { name: 'thing', params: { id: '3' }, query: {} } },
				provide: { cnRegistry: { Dirtying } },
			},
		})
		await w.vm.$nextTick()
		const button = w.find('.dirtying')
		expect(button.exists()).toBe(true)

		await button.trigger('click')

		expect(w.vm.dirtyTabs).toEqual({ edit: true })
	})
})
