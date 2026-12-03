/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A manifest column's `template` and `valueWhen` reach the table, so an
 * object-list cell can read "case type, company" and a pill can be named by
 * row rules. A column without them is unchanged.
 *
 * @spec openspec/changes/object-list-column-template-value-when/specs/object-list-column-template-value-when/spec.md
 */
import { shallowMount } from '@vue/test-utils'
import CnObjectListWidget from '../../src/components/CnObjectListWidget/CnObjectListWidget.vue'

function mountWith(columns) {
	return shallowMount(CnObjectListWidget, {
		propsData: { content: { register: 'r', schema: 'case', columns } },
		stubs: { CnDataTable: true, CnFormDialog: true },
		mocks: { t: (_app, s) => s },
	})
}

describe('CnObjectListWidget column template and valueWhen', () => {
	it('passes template through', async () => {
		const w = mountWith([{ key: 'title', label: 'Zaak', template: '{caseType.title}, {initiatorDisplayName}' }])
		w.vm.rows = []
		await w.vm.$nextTick()
		expect(w.vm.resolvedColumns[0].template).toBe('{caseType.title}, {initiatorDisplayName}')
	})

	it('passes valueWhen through', async () => {
		const rules = [{ when: { field: 'caseType.category', op: 'eq', value: 'Inschrijven' }, value: 'Inschrijven' }]
		const w = mountWith([{ key: 'caseType.category', label: 'Soort', widget: 'badge', valueWhen: rules }])
		w.vm.rows = []
		await w.vm.$nextTick()
		expect(w.vm.resolvedColumns[0].valueWhen).toEqual(rules)
	})

	it('leaves a column without them as it was', async () => {
		const w = mountWith([{ key: 'title', label: 'Zaak' }])
		w.vm.rows = []
		await w.vm.$nextTick()
		expect(w.vm.resolvedColumns[0].template).toBeUndefined()
		expect(w.vm.resolvedColumns[0].valueWhen).toBeUndefined()
	})
})
