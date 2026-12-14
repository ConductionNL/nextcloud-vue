/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Small display fixes: an object table row's action menu is named after the
 * row (#2186), an object row shows its full title on hover (#2136), and a
 * swatch cell's text ellipses with a title (#2149).
 */
import { mount } from '@vue/test-utils'
import CnCellRenderer from '../../src/components/CnCellRenderer/CnCellRenderer.vue'
import CnObjectRow from '../../src/components/CnObjectRow/CnObjectRow.vue'
import CnWidgetObjectTable from '../../src/components/CnWidgetObjectTable/CnWidgetObjectTable.vue'

describe('CnWidgetObjectTable row action label (#2186)', () => {
	const label = (columns, row) => CnWidgetObjectTable.methods.rowActionsLabel.call({ columns }, row)

	it('names the row by its first column', () => {
		expect(label([{ key: 'title' }, { key: 'status' }], { title: 'Vergunning 12', status: 'open' })).toBe('Vergunning 12')
	})

	it('falls back to the object name', () => {
		expect(label([{ key: 'meta' }], { meta: { a: 1 }, '@self': { name: 'Zaak 7' } })).toBe('Zaak 7')
	})
})

describe('CnObjectRow hover title (#2136)', () => {
	it('carries the full title and subtitle as a tooltip', () => {
		const w = mount(CnObjectRow, { props: { object: { title: 'A very long title', url: 'And its subtitle' }, config: { subtitleField: 'url' } } })
		expect(w.find('.cn-object-row__title').attributes('title')).toBe('A very long title')
		expect(w.find('.cn-object-row__subtitle').attributes('title')).toBe('And its subtitle')
	})
})

describe('CnCellRenderer swatch text (#2149)', () => {
	it('wraps the text in an ellipsing span with the value as its title', () => {
		const w = mount(CnCellRenderer, {
			props: { value: 'In behandeling', row: { color: '#f00' }, property: {}, format: { style: 'swatch', colorField: 'color' } },
		})
		expect(w.find('.cn-cell-renderer__swatch-text').attributes('title')).toBe('In behandeling')
	})
})
