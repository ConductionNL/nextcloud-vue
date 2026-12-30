/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Given an index with date buckets, a field marked `inlineEdit` can be changed
 * in the row: the table shows an input and emits `cell-edit`.
 *
 * @spec openspec/changes/computed-fields-and-buckets/specs/computed-fields/spec.md
 */
import { mount } from '@vue/test-utils'
import CnDataTable from '../../src/components/CnDataTable/CnDataTable.vue'

const today = new Date()
const isoDays = (days) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + days, 12).toISOString()
const ROWS = [
	{ id: 'a', title: 'Late task', note: 'call back', due: isoDays(-2) },
	{ id: 'b', title: 'Soon task', note: '', due: isoDays(3) },
]
const BUCKETS = { field: 'due', buckets: [{ key: 'overdue', label: 'Overdue', before: 0 }, { key: 'week', label: 'This week', before: 7 }, { key: 'later', label: 'Later' }] }

function mountTable(columns) {
	return mount(CnDataTable, {
		props: { rows: ROWS, columns, dateBuckets: BUCKETS },
		global: { mocks: { t: (_a, s) => s } },
	})
}

describe('CnDataTable inline edit in bucketed rows', () => {
	it('shows an input with the stored value under the bucket headings', () => {
		const w = mountTable([{ key: 'title', label: 'Title' }, { key: 'note', label: 'Note', inlineEdit: true }])
		expect(w.text()).toContain('Overdue')
		expect(w.text()).toContain('This week')
		const inputs = w.findAll('[data-testid="cn-cell-inline-edit"]')
		expect(inputs.length).toBe(2)
		expect(inputs[0].element.value).toBe('call back')
		expect(inputs[0].attributes('aria-label')).toBe('Note')
	})

	it('emits cell-edit with the row, the key and the typed value', async () => {
		const w = mountTable([{ key: 'title', label: 'Title' }, { key: 'note', label: 'Note', inlineEdit: true }])
		const input = w.findAll('[data-testid="cn-cell-inline-edit"]')[1]
		input.element.value = 'ask for the quote'
		await input.trigger('change')
		expect(w.emitted('cell-edit')).toEqual([[{ row: ROWS[1], key: 'note', value: 'ask for the quote' }]])
	})

	it('emits nothing when the value is unchanged', async () => {
		const w = mountTable([{ key: 'note', label: 'Note', inlineEdit: true }])
		await w.findAll('[data-testid="cn-cell-inline-edit"]')[0].trigger('change')
		expect(w.emitted('cell-edit')).toBeUndefined()
	})

	it('renders a plain cell without inlineEdit', () => {
		const w = mountTable([{ key: 'note', label: 'Note' }])
		expect(w.find('[data-testid="cn-cell-inline-edit"]').exists()).toBe(false)
		expect(w.text()).toContain('call back')
	})
})
