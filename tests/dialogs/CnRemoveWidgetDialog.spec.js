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

const what = (wrapper) => wrapper.find('[data-testid="cn-remove-widget-what"]').text()
const draft = (wrapper) => wrapper.find('[data-testid="cn-remove-widget-draft"]').text()
const confirm = (wrapper) => wrapper.find('[data-testid="cn-remove-widget-confirm"]')

describe('CnRemoveWidgetDialog', () => {
	it('names the widget, the page and the draft', () => {
		const wrapper = mountDialog({ restoreHint: 'Dashboard settings, tab Versions' })
		expect(wrapper.vm.dialogTitle).toBe('Remove widget?')
		expect(what(wrapper)).toBe('The widget Weather leaves My workspace, with its own settings.')
		expect(draft(wrapper)).toContain('use Dashboard settings, tab Versions.')
		expect(confirm(wrapper).text()).toBe('Remove')
	})

	it('board LpRemoveWidget: the widget\'s name is in bold, the sentence reads the same', () => {
		const wrapper = mountDialog()
		const what = wrapper.find('[data-testid="cn-remove-widget-what"]')
		expect(what.find('.cn-remove-widget-dialog__name').text()).toBe('Weather')
		expect(what.text()).toBe(wrapper.vm.whatSentence)
	})

	it('board LpRemoveWidget: Remove carries the bin icon', () => {
		const confirm = mountDialog().find('[data-testid="cn-remove-widget-confirm"]')
		expect(confirm.findComponent({ name: 'DeleteOutlineIcon' }).exists()).toBe(true)
	})

	it('says a tile leaves only the page', () => {
		const wrapper = mountDialog({ kind: 'tile', widgetName: 'Talk' })
		expect(wrapper.vm.dialogTitle).toBe('Remove tile?')
		expect(what(wrapper)).toBe('The tile Talk leaves My workspace. The app itself stays reachable from the app menu.')
	})

	it('lists what a container takes with it and counts it on the button', () => {
		const wrapper = mountDialog({ kind: 'container', widgetName: 'Apps', children: ['Talk', 'Files'], childKind: 'tile' })
		expect(wrapper.vm.dialogTitle).toBe('Remove container?')
		expect(what(wrapper)).toBe('The container Apps holds 2 tiles. They go with it.')
		expect(wrapper.findAll('[data-testid="cn-remove-widget-children"] li').map((li) => li.text())).toEqual(['Talk', 'Files'])
		expect(draft(wrapper)).toBe('Want to keep them? Drag them out of the container first.')
		expect(confirm(wrapper).text()).toBe('Remove with 2 tiles')
	})

	it('counts a container by childCount when no names are given', () => {
		const wrapper = mountDialog({ kind: 'container', widgetName: 'Apps', childCount: 6 })
		expect(what(wrapper)).toBe('The container Apps holds 6 widgets. They go with it.')
		expect(confirm(wrapper).text()).toBe('Remove with 6 widgets')
	})

	it('says an empty container is empty', () => {
		const wrapper = mountDialog({ kind: 'container', widgetName: 'Apps' })
		expect(what(wrapper)).toBe('The container Apps is empty.')
		expect(confirm(wrapper).text()).toBe('Remove')
	})

	it('says a removal without a draft is saved at once', () => {
		expect(draft(mountDialog({ draft: false }))).toBe('This is saved at once.')
	})

	it('emits confirm on Remove and close on Cancel', async () => {
		const wrapper = mountDialog()
		await confirm(wrapper).trigger('click')
		await wrapper.find('[data-testid="cn-remove-widget-cancel"]').trigger('click')
		expect(wrapper.emitted('confirm')).toHaveLength(1)
		expect(wrapper.emitted('close')).toHaveLength(1)
	})
})
