/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Only open-source licences for open source, on a form page too: the
 * licence select narrows to the allowed row and a stale value is cleared.
 *
 * @spec openspec/changes/form-conditions-from-schema/specs/dialog-system/spec.md#requirement-a-dependent-property-offers-only-the-allowed-values
 */
import { shallowMount } from '@vue/test-utils'
import CnFormPage from '../../src/components/CnFormPage/CnFormPage.vue'

const TABLE = { controlledBy: 'licentietype', allowed: { 'Open source': ['EUPL-1.2', 'MIT'], 'Closed source': [] } }
const FIELDS = [
	{ key: 'licentietype', type: 'enum', label: 'Licence type', enum: ['Open source', 'Closed source', 'Mixed'] },
	{ key: 'licence', type: 'enum', label: 'Licence', enum: ['EUPL-1.2', 'MIT', 'Proprietary'], 'x-openregister-dependent-values': TABLE },
]
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
const mountPage = () => shallowMount(CnFormPage, { propsData: { fields: FIELDS } })
const offered = (w) => w.vm.withDependentValues(FIELDS[1]).enum

describe('CnFormPage dependent values', () => {
	it('offers the row of the controlling value, nothing for an empty row, everything without a row', async () => {
		const w = mountPage()
		await tick()
		expect(offered(w)).toEqual(['EUPL-1.2', 'MIT', 'Proprietary'])
		w.vm.updateField('licentietype', 'Open source')
		expect(offered(w)).toEqual(['EUPL-1.2', 'MIT'])
		w.vm.updateField('licentietype', 'Closed source')
		expect(offered(w)).toEqual([])
		w.vm.updateField('licentietype', 'Mixed')
		expect(offered(w)).toEqual(['EUPL-1.2', 'MIT', 'Proprietary'])
	})

	it('clears a licence the new row does not allow and keeps one it does', async () => {
		const w = mountPage()
		await tick()
		w.vm.updateField('licentietype', 'Open source')
		w.vm.updateField('licence', 'MIT')
		await w.vm.$nextTick()
		expect(w.vm.formData.licence).toBe('MIT')
		w.vm.updateField('licentietype', 'Closed source')
		await w.vm.$nextTick()
		expect(w.vm.formData.licence).toBeNull()
	})

	it('reads dependentValues as well as the schema annotation', () => {
		const w = mountPage()
		expect(w.vm.dependentValuesOf({ dependentValues: TABLE })).toBe(TABLE)
		expect(w.vm.dependentValuesOf({ key: 'x' })).toBeNull()
	})
})
