/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `format: { style: 'date', relative: 'week' }` (REQ-WCH-008): the cell reads
 * Today / Tomorrow / a weekday in a `<time datetime>`, marks today, and marks a
 * past day as overdue unless the row is done.
 *
 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md#requirement-empty-cells-are-empty-dates-within-the-week-are-relative
 */
import { mount } from '@vue/test-utils'

const CnCellRenderer = require('../../src/components/CnCellRenderer/CnCellRenderer.vue').default

const NOW = new Date(2026, 9, 9, 15, 0, 0)
const at = (d) => new Date(2026, 9, d, 12, 0, 0).toISOString()
const week = { style: 'date', relative: 'week', doneField: 'status' }

function cell(value, row = {}, format = week) {
	return mount(CnCellRenderer, { propsData: { value, row, property: { type: 'string', format: 'date-time' }, format } })
}

describe('CnCellRenderer week-relative date', () => {
	beforeEach(() => {
		jest.useFakeTimers()
		jest.setSystemTime(NOW)
	})
	afterEach(() => jest.useRealTimers())

	it('draws today in a time element with the today class', () => {
		const time = cell(at(9)).find('[data-testid="cn-cell-renderer-week-date"]')
		expect(time.element.tagName).toBe('TIME')
		expect(time.text()).toBe('Today')
		expect(time.attributes('datetime')).toBe(at(9))
		expect(time.classes()).toContain('cn-cell--today')
	})

	it('reads tomorrow without a mark and a past day as overdue', () => {
		const tomorrow = cell(at(10)).find('time')
		expect(tomorrow.text()).toBe('Tomorrow')
		expect(tomorrow.classes()).not.toContain('cn-cell--overdue')
		expect(cell(at(8), { status: 'needs-action' }).find('time').classes()).toContain('cn-cell--overdue')
	})

	it('never marks a done row overdue', () => {
		expect(cell(at(8), { status: 'completed' }).find('time').classes()).not.toContain('cn-cell--overdue')
	})

	it('leaves an empty value empty', () => {
		const wrapper = cell(undefined)
		expect(wrapper.find('[data-testid="cn-cell-renderer-week-date"]').exists()).toBe(false)
		expect(wrapper.text()).toBe('')
	})
})
