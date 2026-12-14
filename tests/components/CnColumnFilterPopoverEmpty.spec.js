/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A column with `filterEmpty` shows a "no value" checkbox in its header
 * filter (pipelinq lead-management 16, "Unassigned" on the Owner column).
 * Checked, it locks the term and applies `{ empty: true }`; Clear unchecks it.
 *
 * @spec openspec/specs/cn-data-table/spec.md#requirement-a-column-filter-can-ask-for-an-empty-value
 */
import { mount } from '@vue/test-utils'
import CnColumnFilterPopover from '../../src/components/CnDataTable/CnColumnFilterPopover.vue'
import { columnFilterDef } from '../../src/utils/columnFilters.js'

const owner = columnFilterDef({ key: 'assignee', label: 'Owner', filterEmpty: 'Unassigned' }, { properties: { assignee: { type: 'string' } } })

/**
 * @param {object} def The filter definition.
 * @param {object} [state] The column state.
 * @return {object} The mounted panel.
 */
function panel(def, state = {}) {
	return mount(CnColumnFilterPopover, { props: { def, state, label: 'Owner', teleport: false } })
}

describe('CnColumnFilterPopover with a "no value" choice', () => {
	it('shows the choice under the term and applies it, locking the term', async () => {
		const w = panel(owner)
		const empty = w.find('[data-testid="cn-column-filter-empty"]')
		expect(empty.exists()).toBe(true)
		expect(w.text()).toContain('Unassigned')
		await empty.setValue(true)
		expect(w.find('[data-testid="cn-column-filter-text"]').attributes('disabled')).toBeDefined()
		await w.find('[data-testid="cn-column-filter-apply"]').trigger('click')
		expect(w.emitted('apply')[0][0]).toEqual({ value: '', empty: true })
	})

	it('opens checked from the state and clears to unchecked', async () => {
		const w = panel(owner, { value: '', empty: true })
		expect(w.find('[data-testid="cn-column-filter-empty"]').element.checked).toBe(true)
		await w.find('[data-testid="cn-column-filter-clear"]').trigger('click')
		expect(w.emitted('apply')[0][0]).toEqual({ value: '', empty: false })
	})

	it('draws no choice for a column that does not ask for one', () => {
		const plain = columnFilterDef({ key: 'title', label: 'Title' }, { properties: { title: { type: 'string' } } })
		const w = panel(plain)
		expect(w.find('[data-testid="cn-column-filter-empty"]').exists()).toBe(false)
		w.vm.clear()
		expect(w.emitted('apply')[0][0]).toEqual({ value: '' })
	})
})

describe('CnDataTable summary of a "no value" filter', () => {
	it('names the choice, not the marker', async () => {
		const { shallowMount } = await import('@vue/test-utils')
		const { default: CnDataTable } = await import('../../src/components/CnDataTable/CnDataTable.vue')
		const { MISSING_VALUE } = await import('../../src/utils/facets.js')
		const col = { key: 'assignee', label: 'Owner', filterEmpty: 'Unassigned' }
		const w = shallowMount(CnDataTable, {
			props: { columns: [col], rows: [], filterable: true, activeFilters: { assignee: [MISSING_VALUE] }, schema: { properties: { assignee: { type: 'string' } } } },
		})
		expect(w.vm.columnFilterSummary(col)).toBe('Unassigned')
	})
})
