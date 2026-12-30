/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnPageEditor: a widget menu item closes the menu. Configure and Remove open a
 * dialog; a menu left open stays over that dialog and takes the pointer meant
 * for its Cancel and Remove buttons (portaliq designer, cov-pw-d4 13 Dec).
 */

import { NcActionButton } from '@nextcloud/vue'
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import CnPageEditor from '../../src/components/CnPageEditor/CnPageEditor.vue'

const GridStub = {
	name: 'CnDashboardGrid',
	props: ['layout', 'editable', 'columns', 'cellHeight', 'margin', 'float'],
	emits: ['layout-change'],
	render() {
		return h('div', this.layout.map((item) => h('div', { key: item.id }, this.$slots.widget({ item }))))
	},
}

const NcActionsStub = {
	name: 'NcActions',
	render() {
		return h('div', this.$slots.default ? this.$slots.default() : [])
	},
}

describe('CnPageEditor widget menu', () => {
	it('closes after Configure, Duplicate and Remove', () => {
		const wrapper = mount(CnPageEditor, {
			props: {
				page: { version: 1, columns: 12, widgets: [{ id: 'a', type: 'text', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 3, content: {} }] },
				editing: true,
				pageName: 'Home',
			},
			global: {
				stubs: {
					CnDashboardGrid: GridStub,
					NcActions: NcActionsStub,
					CnWidgetPicker: true,
					CnWidgetDropOutline: true,
					CnWidgetSettingsModal: true,
					CnRemoveWidgetDialog: true,
					CnPageLeaveDialog: true,
				},
			},
		})
		const buttons = wrapper.findAllComponents(NcActionButton)
		expect(buttons.map((b) => b.attributes('data-testid'))).toEqual([
			'cn-page-editor-configure-a',
			'cn-page-editor-duplicate-a',
			'cn-page-editor-remove-a',
		])
		for (const button of buttons) {
			// The jest mock declares no props, so the binding is on the vnode.
			expect(button.vm.$.vnode.props.closeAfterClick).toBe(true)
		}
	})
})
