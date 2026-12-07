/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnRemoveWidgetDialog: the one "Remove widget?" question (hydra change
 * shared-page-editor-kit, board LpRemoveWidget).
 */

import { mount } from '@vue/test-utils'
import CnRemoveWidgetDialog from '../../src/dialogs/CnRemoveWidgetDialog.vue'

/**
 * @param {object} props Props.
 * @return {object} The wrapper.
 */
function mountDialog(props = {}) {
	return mount(CnRemoveWidgetDialog, { props: { open: true, widgetName: 'Weather', pageName: 'My workspace', ...props } })
}

describe('CnRemoveWidgetDialog', () => {
	it('names the widget, the page and the draft', () => {
		const wrapper = mountDialog({ restoreHint: 'Dashboard settings, tab Versions' })
		expect(wrapper.vm.dialogTitle).toBe('Remove widget?')
		expect(wrapper.find('[data-testid="cn-remove-widget-what"]').text()).toBe('Weather leaves My workspace, with its own settings.')
		expect(wrapper.find('[data-testid="cn-remove-widget-draft"]').text()).toContain('use Dashboard settings, tab Versions.')
	})

	it('says a tile leaves only the page', () => {
		const wrapper = mountDialog({ kind: 'tile', widgetName: 'Talk' })
		expect(wrapper.vm.dialogTitle).toBe('Remove tile?')
		expect(wrapper.find('[data-testid="cn-remove-widget-what"]').text()).toContain('The app itself stays reachable')
	})

	it('says how many widgets a container takes with it', () => {
		const wrapper = mountDialog({ kind: 'container', widgetName: 'Apps', childCount: 6 })
		expect(wrapper.vm.dialogTitle).toBe('Remove container?')
		expect(wrapper.find('[data-testid="cn-remove-widget-what"]').text()).toBe('Apps holds 6 widgets. They go with it.')
	})

	it('says a removal without a draft is saved at once', () => {
		const wrapper = mountDialog({ draft: false })
		expect(wrapper.find('[data-testid="cn-remove-widget-draft"]').text()).toBe('This is saved at once.')
	})

	it('emits confirm on Remove and close on Cancel', async () => {
		const wrapper = mountDialog()
		await wrapper.find('[data-testid="cn-remove-widget-confirm"]').trigger('click')
		await wrapper.find('[data-testid="cn-remove-widget-cancel"]').trigger('click')
		expect(wrapper.emitted('confirm')).toHaveLength(1)
		expect(wrapper.emitted('close')).toHaveLength(1)
	})
})
