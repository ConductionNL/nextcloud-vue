/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A team lead's "Termijnen in gevaar": each row carries the action it asks
 * for next ("Rappel sturen", "Herverdelen"), picked by rules over the row.
 *
 * @spec openspec/changes/cell-next-action/specs/cell-next-action/spec.md
 */
import { mount } from '@vue/test-utils'

const CnCellRenderer = require('../../src/components/CnCellRenderer/CnCellRenderer.vue').default

const rules = [
	{ when: { field: 'paused', op: 'eq', value: true }, label: 'Send a reminder' },
	{ when: { field: 'overdueDays', op: 'gt', value: 0 }, label: 'Escalate {number}', href: '/escalate/{id}' },
	{ label: 'Follow' },
]

/**
 * Mount a next action cell.
 *
 * @param {object} row The row.
 * @param {object} widgetProps The widget props.
 * @param {unknown} value The cell's own value.
 * @return {object} The wrapper.
 */
function cell(row, widgetProps = { rules, href: '/cases/{id}' }, value = null) {
	return mount(CnCellRenderer, {
		propsData: { value, property: { type: 'string' }, widget: 'nextAction', widgetProps, row },
		global: { provide: { cnTranslate: (key) => (key === 'Send a reminder' ? 'Rappel sturen' : key) } },
	})
}

describe('CnCellRenderer nextAction', () => {
	it('takes the first rule that holds, translated, with the default href', () => {
		const button = cell({ id: 'a1', paused: true, overdueDays: 3 }).find('[data-testid="cn-cell-next-action"]')
		expect(button.text()).toBe('Rappel sturen')
		expect(button.attributes('href')).toBe('/cases/a1')
	})

	it('fills the label and lets a rule name its own href', () => {
		const button = cell({ id: 'b2', number: 'HR-1', overdueDays: 2 }).find('[data-testid="cn-cell-next-action"]')
		expect(button.text()).toBe('Escalate HR-1')
		expect(button.attributes('href')).toBe('/escalate/b2')
	})

	it('falls through to a rule without a condition', () => {
		expect(cell({ id: 'c', overdueDays: 0 }).find('[data-testid="cn-cell-next-action"]').text()).toBe('Follow')
	})

	it('uses the cell value when no rule applies', () => {
		const wrapper = cell({ id: 'd' }, { href: '/cases/{id}' }, 'Call back')
		expect(wrapper.find('[data-testid="cn-cell-next-action"]').text()).toBe('Call back')
	})

	it('draws nothing without a rule or a value', () => {
		expect(cell({ id: 'e' }, { rules: [] }).find('[data-testid="cn-cell-next-action"]').exists()).toBe(false)
	})

	it('draws plain text when there is nowhere to go', () => {
		const wrapper = cell({ id: 'f' }, { rules: [{ label: 'Follow' }] })
		const el = wrapper.find('[data-testid="cn-cell-next-action"]')
		expect(el.element.tagName).toBe('SPAN')
		expect(el.text()).toBe('Follow')
	})

	it('refuses an unsafe href', () => {
		const wrapper = cell({ id: 'g', url: 'javascript:alert(1)' }, { rules: [{ label: 'Open', href: '{url}' }] })
		expect(wrapper.find('[data-testid="cn-cell-next-action"]').element.tagName).toBe('SPAN')
	})

	it('draws an outlined button only with widgetProps.bordered', () => {
		const plain = cell({ id: 'h', paused: true }).find('[data-testid="cn-cell-next-action"]')
		expect(plain.classes()).not.toContain('cn-cell-renderer__next-action--bordered')
		const bordered = cell({ id: 'h', paused: true }, { rules, href: '/cases/{id}', bordered: true }).find('[data-testid="cn-cell-next-action"]')
		expect(bordered.classes()).toContain('cn-cell-renderer__next-action--bordered')
	})
})
