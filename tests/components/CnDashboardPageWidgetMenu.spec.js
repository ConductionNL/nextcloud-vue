/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * Customize and Hide widget from a dashboard widget's ⋯ menu
 * (widget-chrome REQ-WCH-003): Customize opens the same editor as the
 * edit-mode cog, Hide hides the section through the layout panel's save
 * path so the Widgets button lists it as hidden.
 *
 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md#requirement-configure-and-hide-a-widget-from-its-menu
 */

import { mount } from '@vue/test-utils'
import CnDashboardPage from '@/components/CnDashboardPage/CnDashboardPage.vue'

/**
 * A layout store double recording what it saves.
 *
 * @return {object} The store.
 */
function layoutStore() {
	return {
		loadDashboardLayout: jest.fn(async () => null),
		saveDashboardLayout: jest.fn(async () => true),
		resetDashboardLayout: jest.fn(async () => true),
	}
}

/**
 * Mount a page with two widgets.
 *
 * @param {object} props Extra props.
 * @return {object} The wrapper.
 */
function mountPage(props = {}) {
	return mount(CnDashboardPage, {
		props: {
			title: 'My work',
			pageId: 'MyWork',
			widgets: [
				{ id: 'tickets', title: 'Klanttickets', type: 'custom' },
				{ id: 'tasks', title: 'Mijn taken', type: 'custom' },
			],
			layout: [
				{ id: '1', widgetId: 'tickets', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 3 },
				{ id: '2', widgetId: 'tasks', gridX: 6, gridY: 0, gridWidth: 6, gridHeight: 3 },
			],
			...props,
		},
		global: {
			stubs: {
				CnDashboardGrid: { template: '<div class="grid-stub" />', props: ['layout'] },
				NcButton: { template: '<button><slot /></button>' },
				NcEmptyContent: { template: '<div><slot /></div>' },
				CnWidgetStyleEditorModal: { template: '<div class="editor-stub" />', props: ['widget'] },
			},
		},
	})
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('CnDashboardPage widget menu', () => {
	it('offers Customize only when the page allows editing, Hide only with a layout panel', () => {
		expect(mountPage().vm.widgetMenuProps({ widgetId: 'tickets' })).toMatchObject({ showConfigure: false, showHide: false })
		expect(mountPage({ allowEdit: true, layoutPanel: true }).vm.widgetMenuProps({ widgetId: 'tickets' }))
			.toMatchObject({ showConfigure: true, showHide: true })
	})

	it('opens the widget editor on Customize, outside edit mode', async () => {
		const page = mountPage({ allowEdit: true })
		page.vm.widgetMenuProps({ widgetId: 'tasks' }).onConfigure()
		await tick()
		expect(page.vm.showWidgetConfig).toBe(true)
		expect(page.vm.configWidgetId).toBe('tasks')
	})

	it('hides the widget and saves the layout with hidden: true', async () => {
		const store = layoutStore()
		const page = mountPage({ layoutPanel: true, appId: 'launchpad', userLayoutStore: store })
		await tick()
		await page.vm.widgetMenuProps({ widgetId: 'tickets' }).onHide()
		expect(store.saveDashboardLayout).toHaveBeenCalledTimes(1)
		const items = store.saveDashboardLayout.mock.calls[0][2]
		expect(items.find((i) => i.widgetId === 'tickets').hidden).toBe(true)
		expect(items.find((i) => i.widgetId === 'tasks').hidden).toBeUndefined()
		expect(page.vm.layoutPanelItems.find((e) => e.id === 'tickets').hidden).toBe(true)
	})
})

describe('CnDashboardPage widget menu actions', () => {
	it('resolves the manifest menuActions for the top of the widget menu', () => {
		const page = mountPage({
			widgets: [
				{ id: 'tasks', title: 'Mijn taken', type: 'custom', menuActions: [{ label: 'Nieuwe taak', icon: 'Plus', action: { type: 'open-form', schema: 'nc-task' } }] },
			],
			layout: [{ id: '1', widgetId: 'tasks', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 3 }],
		})
		const actions = page.vm.widgetMenuProps({ widgetId: 'tasks' }).menuActions
		expect(actions.map((a) => a.label)).toEqual(['Nieuwe taak'])
		expect(typeof actions[0].run).toBe('function')
		expect(page.vm.widgetMenuProps({ widgetId: 'other' }).menuActions).toEqual([])
	})
})
