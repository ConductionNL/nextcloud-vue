/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A table whose own box is narrower than 600px draws its rows as cards
 * (`stackOnNarrow`, on by default): the table carries the narrow class, the
 * cells carry their column names, and selection, row actions and row click
 * keep working. jsdom has no layout, so the box width is set by hand.
 *
 * @spec openspec/specs/phone-width-layout/spec.md#requirement-a-narrow-table-shows-its-rows-as-cards
 */
import { mount } from '@vue/test-utils'
import fs from 'fs'
import path from 'path'
import CnDataTable from '../../src/components/CnDataTable/CnDataTable.vue'

const COLUMNS = [{ key: 'name', label: 'Name' }, { key: 'role', label: 'Role' }, { key: 'level', label: 'Level' }]
const ROWS = [{ id: 'a1', name: 'Steadfast heart', role: 'Defence', level: 2 }]

/**
 * Give the scrollport a width and let the table measure it.
 *
 * @param {object} w The mounted wrapper.
 * @param {number} width The box width in px.
 * @return {Promise<void>}
 */
async function sizeTo(w, width) {
	Object.defineProperty(w.vm.$refs.scrollEl, 'clientWidth', { configurable: true, value: width })
	w.vm.measureScrollOverflow()
	await w.vm.$nextTick()
}

describe('CnDataTable stackOnNarrow', () => {
	it('draws cards when its box is under 600px', async () => {
		const w = mount(CnDataTable, { props: { columns: COLUMNS, rows: ROWS } })
		await sizeTo(w, 360)
		expect(w.find('table').classes()).toContain('cn-data-table--narrow')
		const labels = w.findAll('tbody td').map((td) => td.attributes('data-label'))
		expect(labels).toEqual(['Name', 'Role', 'Level'])
		expect(w.find('tbody td').classes()).toContain('cn-table-col--title')
	})

	it('follows the box, not the screen: a 480px pane shows cards and 800px a table', async () => {
		const w = mount(CnDataTable, { props: { columns: COLUMNS, rows: ROWS } })
		await sizeTo(w, 480)
		expect(w.find('table').classes()).toContain('cn-data-table--narrow')
		await sizeTo(w, 800)
		expect(w.find('table').classes()).not.toContain('cn-data-table--narrow')
		expect(w.findAll('tbody td').some((td) => td.attributes('data-label') !== undefined)).toBe(false)
	})

	it('keeps the table with stackOnNarrow false', async () => {
		const w = mount(CnDataTable, { props: { columns: COLUMNS, rows: ROWS, stackOnNarrow: false } })
		await sizeTo(w, 360)
		expect(w.find('table').classes()).not.toContain('cn-data-table--narrow')
	})

	it('leaves a fitWidth table fitted', async () => {
		const w = mount(CnDataTable, { props: { columns: COLUMNS, rows: ROWS, fitWidth: true } })
		await sizeTo(w, 342)
		expect(w.find('table').classes()).not.toContain('cn-data-table--narrow')
	})

	it('does not switch before it has a width (unmeasured, hidden)', async () => {
		const w = mount(CnDataTable, { props: { columns: COLUMNS, rows: ROWS } })
		await sizeTo(w, 0)
		expect(w.find('table').classes()).not.toContain('cn-data-table--narrow')
	})

	it('keeps selection, row actions and row click on a card', async () => {
		const w = mount(CnDataTable, {
			props: { columns: COLUMNS, rows: ROWS, selectable: true, rowClickToView: true },
			slots: { 'row-actions': '<button class="act">Open</button>' },
		})
		await sizeTo(w, 360)
		const row = w.find('tbody tr.cn-table-row')
		expect(row.find('td.cn-table-col--checkbox').exists()).toBe(true)
		expect(row.find('td.cn-table-col--actions .act').exists()).toBe(true)
		await row.find('td.cn-table-col--title').trigger('click')
		expect(w.emitted('row-click')).toBeTruthy()
		row.find('td.cn-table-col--checkbox').findComponent({ name: 'NcCheckboxRadioSwitch' }).vm.$emit('update:modelValue', true)
		await w.vm.$nextTick()
		expect(w.emitted('select')).toBeTruthy()
	})

	it('styles the card without a media query and drops the label on the heading', () => {
		const css = fs.readFileSync(path.resolve(__dirname, '../../src/css/table.css'), 'utf8')
		expect(css).toMatch(/\n\.cn-data-table--narrow td\[data-label\]::before \{/)
		expect(css).toMatch(/\.cn-data-table--narrow td\.cn-table-col--title::before \{\s*content: none;/)
	})

	it('shows the hidden head while a sort or filter button in it has focus', () => {
		const css = fs.readFileSync(path.resolve(__dirname, '../../src/css/table.css'), 'utf8')
		expect(css).toMatch(/\.cn-data-table--narrow thead \{[^}]*clip-path: inset\(50%\);/)
		expect(css).toMatch(/\.cn-data-table--narrow thead:focus-within \{[^}]*position: static;[^}]*clip-path: none;/)
	})
})
