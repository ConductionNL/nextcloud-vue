/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The mark cell (`widget: "mark"`): a 4px bar in a tone picked by the date
 * widget's `variantWhen` rules, else `widgetProps.variant`, else primary.
 *
 * @spec openspec/changes/cell-mark/specs/cell-mark/spec.md
 */
const { mount } = require('@vue/test-utils')
const CnCellRenderer = require('../../src/components/CnCellRenderer/CnCellRenderer.vue').default

const RULES = [{ op: 'lt', value: 0, variant: 'error' }, { op: 'lte', value: 7, variant: 'warning' }]

function inDays(n) {
	const d = new Date()
	d.setDate(d.getDate() + n)
	return d.toISOString().slice(0, 10)
}

function mark(value, widgetProps = {}) {
	return mount(CnCellRenderer, { propsData: { value, row: {}, widget: 'mark', widgetProps } }).find('[data-testid="cn-cell-mark"]')
}

describe('mark cell', () => {
	it('draws one decorative bar', () => {
		const bar = mark(inDays(30), { variantWhen: RULES })
		expect(bar.exists()).toBe(true)
		expect(bar.attributes('aria-hidden')).toBe('true')
		expect(bar.text()).toBe('')
	})

	it('takes its tone from the date rules', () => {
		expect(mark(inDays(2), { variantWhen: RULES }).classes()).toContain('cn-cell-renderer__mark--warning')
		expect(mark(inDays(-1), { variantWhen: RULES }).classes()).toContain('cn-cell-renderer__mark--error')
	})

	it('falls back to widgetProps.variant, then primary', () => {
		expect(mark(inDays(30), { variantWhen: RULES, variant: 'neutral' }).classes()).toContain('cn-cell-renderer__mark--neutral')
		expect(mark(null, { variantWhen: RULES }).classes()).toContain('cn-cell-renderer__mark--primary')
		expect(mark(null).classes()).toContain('cn-cell-renderer__mark--primary')
		expect(mark(null, { variant: 'bogus' }).classes()).toContain('cn-cell-renderer__mark--primary')
	})

	it('draws no bar for another widget', () => {
		const wrapper = mount(CnCellRenderer, { propsData: { value: inDays(2), row: {}, widget: 'date', widgetProps: { variantWhen: RULES } } })
		expect(wrapper.find('[data-testid="cn-cell-mark"]').exists()).toBe(false)
	})
})
