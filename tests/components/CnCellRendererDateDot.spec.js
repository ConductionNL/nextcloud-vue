/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * date-cell-dot-longdate: a team lead's "Termijnen in gevaar" Termijn column
 * reads as a status line, a dot in the tone colour then the text.
 *
 * @spec openspec/changes/date-cell-dot-longdate/specs/date-cell-dot-longdate/spec.md
 */
import { mount } from '@vue/test-utils'
import { resolveDue } from '../../src/utils/dueText.js'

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

const DAY = 24 * 60 * 60 * 1000

describe('CnCellRenderer date marker dot', () => {
	it('leads a due date with the dot class in its tone', () => {
		const due = { overdueLabel: { one: '{count} dag te laat', other: '{count} dagen te laat' } }
		const el = cell(new Date(Date.now() - 22 * DAY).toISOString(), { due, marker: 'dot' }).find('[data-testid="cn-cell-renderer-due"]')
		expect(el.classes()).toContain('cn-cell-renderer__date--dot')
		expect(el.classes()).toContain('cn-cell-renderer__date--error')
		expect(el.text()).toBe('22 dagen te laat')
	})

	it('adds the dot to a plain date too', () => {
		const wrapper = cell('2026-03-03', { marker: 'dot' })
		expect(wrapper.find('time.cn-cell-renderer__date').classes()).toContain('cn-cell-renderer__date--dot')
	})

	it('draws no dot without the option', () => {
		const wrapper = cell(new Date(Date.now() + 3 * DAY).toISOString(), { due: {} })
		expect(wrapper.find('.cn-cell-renderer__date--dot').exists()).toBe(false)
	})
})

describe('resolveDue {longdate}', () => {
	const NOW = new Date('2026-12-02T09:00:00')

	it('writes the month out for an upcoming term', () => {
		const text = resolveDue('2026-12-03T12:00:00', { upcomingLabel: { one: '{longdate}', other: '{longdate}' } }, (x) => x, NOW, {}).text
		expect(text).toMatch(/December|december/)
		expect(text).not.toBe(resolveDue('2026-12-03T12:00:00', { upcomingLabel: { one: '{date}', other: '{date}' } }, (x) => x, NOW, {}).text)
	})

	it('leaves a label without the token unchanged', () => {
		expect(resolveDue('2026-12-05T12:00:00', { upcomingLabel: { one: 'nog {count} dag', other: 'nog {count} dagen' } }, (x) => x, NOW, {}).text).toBe('nog 3 dagen')
	})
})
