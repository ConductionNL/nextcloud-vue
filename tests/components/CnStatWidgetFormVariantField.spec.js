/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnStatWidgetForm: the colour from a data field (`variantField` and
 * `variantMap`) round-trips, and a form that never touches it emits the blob
 * it always has.
 */
import { shallowMount } from '@vue/test-utils'
import CnStatWidgetForm from '../../src/components/CnStatWidgetForm/CnStatWidgetForm.vue'

/**
 * Mount the form on a stored content blob.
 *
 * @param {object|null} content The stored content, or null for create mode.
 * @return {object} The wrapper.
 */
function mountForm(content) {
	return shallowMount(CnStatWidgetForm, {
		props: content ? { editingWidget: { content } } : {},
	})
}

/**
 * The last content blob the form emitted.
 *
 * @param {object} w The wrapper.
 * @return {object} The emitted content.
 */
function lastContent(w) {
	return w.emitted('update:content').at(-1)[0]
}

beforeEach(() => {
	jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ results: [] }) })
})

afterEach(() => {
	jest.restoreAllMocks()
})

describe('CnStatWidgetForm: colour from a data field', () => {
	it('emits no variantField or variantMap when the field is left empty', () => {
		const w = mountForm(null)
		w.vm.updateField('label', 'Weekly use')

		const emitted = lastContent(w)
		expect(emitted.variantField).toBeUndefined()
		expect(emitted.variantMap).toBeUndefined()
	})

	it('writes the field alone when no colour per value is given', () => {
		const w = mountForm(null)
		w.vm.updateField('dataVariantField', 'paceStatus')

		const emitted = lastContent(w)
		expect(emitted.variantField).toBe('paceStatus')
		expect(emitted.variantMap).toBeUndefined()
	})

	it('writes the colour per value and leaves out a row still being typed', () => {
		const w = mountForm(null)
		w.vm.updateField('dataVariantField', 'status')
		w.vm.addRow('dataVariantRows', { value: 'busy', variant: 'warning' })
		w.vm.addRow('dataVariantRows', { value: 'out', variant: 'error' })
		w.vm.addRow('dataVariantRows', { value: '', variant: 'success' })

		expect(lastContent(w).variantMap).toEqual({ busy: 'warning', out: 'error' })
	})

	it('reads a stored field and map back and keeps them on save', () => {
		const w = mountForm({
			label: 'Weekly use',
			source: { register: 'p', schema: 'usage', metric: 'count', filter: {} },
			variantField: 'status',
			variantMap: { ok: 'success', busy: 'warning' },
			variantWhen: [{ op: 'gte', value: 90, variant: 'error' }],
		})
		expect(w.vm.dataVariantField).toBe('status')
		expect(w.vm.dataVariantRows).toEqual([{ value: 'ok', variant: 'success' }, { value: 'busy', variant: 'warning' }])

		w.vm.updateField('label', 'Use this week')
		const emitted = lastContent(w)
		expect(emitted.variantField).toBe('status')
		expect(emitted.variantMap).toEqual({ ok: 'success', busy: 'warning' })
		expect(emitted.variantWhen).toEqual([{ op: 'gte', value: 90, variant: 'error' }])
	})

	it('drops the map with the field when the field is cleared', () => {
		const w = mountForm({ label: 'Weekly use', variantField: 'status', variantMap: { ok: 'success' } })
		w.vm.updateField('dataVariantField', '')

		const emitted = lastContent(w)
		expect(emitted.variantField).toBeUndefined()
		expect(emitted.variantMap).toBeUndefined()
	})
})
