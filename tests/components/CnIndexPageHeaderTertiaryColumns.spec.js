/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Header buttons as text buttons (`variant: "tertiary"`) and the column
 * chooser beside the title (`action: "columns"`).
 *
 * @spec openspec/changes/index-header-tertiary-and-columns/specs/index-header/spec.md
 */
import { mount } from '@vue/test-utils'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

function mountPage(extra = {}, properties = { title: { type: 'string', title: 'Title' }, status: { type: 'string', title: 'Status' } }) {
	return mount(CnIndexPage, {
		propsData: { title: 'My cases', schema: { title: 'Case', icon: 'Folder', properties }, objects: [], showTitle: true, ...extra },
		global: {
			mocks: { $router: { push: jest.fn() }, $route: { query: {}, name: 'Cases' } },
			stubs: {
				CnActionsBar: true,
				CnSavedViewsControl: true,
				CnDataTable: true,
				CnCardGrid: true,
				CnPagination: true,
				CnContextMenu: true,
				CnRowActions: true,
				CnIndexSidebar: true,
			},
		},
	})
}

describe('CnIndexPage: tertiary header buttons and the columns button', () => {
	it('keeps tertiary and turns an unknown variant into secondary', () => {
		const w = mountPage({ headerButtons: [{ action: 'refresh', label: 'Refresh', variant: 'tertiary' }, { action: 'save-view', variant: 'ghost' }, { action: 'add', variant: 'primary' }] })
		expect(w.vm.resolvedHeaderButtons.map((b) => [b.action, b.variant])).toEqual([['refresh', 'tertiary'], ['save-view', 'secondary'], ['add', 'primary']])
	})

	it('draws the column chooser with its default label and icon', () => {
		const w = mountPage({ headerButtons: [{ action: 'columns', variant: 'tertiary' }] })
		const button = w.vm.resolvedHeaderButtons.find((b) => b.action === 'columns')
		expect(button).toMatchObject({ label: 'Columns', icon: 'ViewColumnOutline', variant: 'tertiary' })
		expect(w.find('[data-testid="cn-index-header-button-columns"]').exists()).toBe(true)
	})

	it('keeps a named label and icon on the column chooser', () => {
		const w = mountPage({ headerButtons: [{ action: 'columns', label: 'Kolommen', icon: 'FilterVariant' }] })
		expect(w.vm.resolvedHeaderButtons[0]).toMatchObject({ label: 'Kolommen', icon: 'FilterVariant', variant: 'secondary' })
	})

	it('toggles a column through the same path as the table-head menu', () => {
		const w = mountPage({ headerButtons: [{ action: 'columns' }] })
		const spy = jest.spyOn(w.vm, 'onColumnsEvent').mockImplementation(() => {})
		const first = w.vm.governedColumns[0].key
		w.vm.toggleColumn(first)
		expect(spy).toHaveBeenCalledWith(expect.not.arrayContaining([first]))
	})

	it('draws no column chooser without columns', () => {
		const spy = jest.spyOn(CnIndexPage.computed, 'governedColumns').mockReturnValue([])
		try {
			const w = mountPage({ headerButtons: [{ action: 'columns' }] })
			expect(w.vm.governedColumns.length).toBe(0)
			expect(w.vm.resolvedHeaderButtons.find((b) => b.action === 'columns')).toBeUndefined()
		} finally {
			spy.mockRestore()
		}
	})

	it('puts the column chooser before Export under the board look, and keeps the declared order without it', () => {
		const buttons = [{ key: 'export', action: 'export', variant: 'tertiary' }, { key: 'columns', action: 'columns', variant: 'tertiary' }, { key: 'add', action: 'add', variant: 'primary' }]
		const order = CnIndexPage.computed.orderedHeaderButtons
		expect(order.call({ resolvedHeaderButtons: buttons, isBoardLook: true }).map((b) => b.action)).toEqual(['columns', 'export', '__buildiq', 'add'])
		expect(order.call({ resolvedHeaderButtons: buttons, isBoardLook: false }).map((b) => b.action)).toEqual(['export', 'columns', 'add'])
	})
})
