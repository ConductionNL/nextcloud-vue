/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A due column with no date says nothing, or its `due.emptyText`, never a
 * bare dash (Ruben, 20 Dec 2026: "What do the — do in task stats").
 *
 * @spec openspec/specs/due-text/spec.md
 */
import { mount } from '@vue/test-utils'

const CnCellRenderer = require('../../src/components/CnCellRenderer/CnCellRenderer.vue').default

/**
 * Mount a date cell.
 *
 * @param {unknown} value The date.
 * @param {object} widgetProps The widget props.
 * @return {object} The wrapper.
 */
function cell(value, widgetProps) {
	return mount(CnCellRenderer, {
		propsData: { value, property: { type: 'string', format: 'date' }, widget: 'date', widgetProps, row: {} },
	})
}

describe('CnCellRenderer due cell without a date', () => {
	it('draws no dash for an empty due date', () => {
		const wrapper = cell(null, { due: { todayLabel: 'vandaag' } })
		expect(wrapper.find('.cn-cell-renderer__dash').exists()).toBe(false)
		expect(wrapper.text()).toBe('')
	})

	it('says the declared empty text instead', () => {
		const wrapper = cell('', { due: { emptyText: 'Geen deadline' } })
		expect(wrapper.find('.cn-cell-renderer__dash').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-cell-renderer-due"]').text()).toBe('Geen deadline')
	})

	it('keeps the dash for a plain empty date column', () => {
		expect(cell(null, {}).find('.cn-cell-renderer__dash').exists()).toBe(true)
	})
})
