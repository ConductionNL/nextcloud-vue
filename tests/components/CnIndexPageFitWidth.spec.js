/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A list with many columns (decidiq's Besluiten) cut a long title to a few
 * letters: the board-look table fixes the title at 18%. `fitWidth` (manifest
 * `config.fitWidth`) reaches CnDataTable's `fitWidth`, so the title column
 * takes the width the other columns leave and ends in an ellipsis.
 */
import { mount } from '@vue/test-utils'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

/**
 * The data table the page draws.
 *
 * @param {object} props Page props.
 * @return {object} The CnDataTable stub's wrapper.
 */
function tableOfPage(props = {}) {
	const wrapper = mount(CnIndexPage, {
		propsData: { title: 'Besluiten', schema: { title: 'Besluit', properties: { title: { type: 'string' } } }, objects: [{ id: 'b1', title: 'Nota hoofdlijnen Wet digitale toegang overheid' }], viewMode: 'table', ...props },
		stubs: { CnDataTable: true, CnCardGrid: true, CnPagination: true, CnActionsBar: true, CnContextMenu: true, CnRowActions: true, CnIndexSidebar: true },
	})
	return wrapper.findComponent({ name: 'CnDataTable' })
}

describe('CnIndexPage fitWidth', () => {
	it('keeps the table layout by default', () => {
		expect(tableOfPage().props('fitWidth')).toBe(false)
	})

	it('hands fitWidth to the table', () => {
		expect(tableOfPage({ fitWidth: true }).props('fitWidth')).toBe(true)
	})
})
