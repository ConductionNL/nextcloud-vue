/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/specs/form-dialog/spec.md#requirement-a-select-field-can-read-its-options-from-a-source
 */
jest.mock('../../src/utils/optionsFrom.js', () => ({
	...jest.requireActual('../../src/utils/optionsFrom.js'),
	loadOptionsFrom: jest.fn(),
}))

import { loadOptionsFrom } from '../../src/utils/optionsFrom.js'
import { flush, mountForm } from '../support/formPageHarness.js'

const field = { key: 'client', type: 'string', label: 'Client', optionsFrom: { register: 'crm', schema: 'client' } }

describe('CnFormPage optionsFrom', () => {
	beforeEach(() => loadOptionsFrom.mockReset())

	it('draws the field as a select over the source\'s records', async () => {
		loadOptionsFrom.mockResolvedValueOnce([{ id: 'c-1', label: 'Acme' }, { id: 'c-2', label: 'Globex' }])
		const w = mountForm({ fields: [field] })
		await flush()
		expect(loadOptionsFrom).toHaveBeenCalledWith({ register: 'crm', schema: 'client' })
		const rendered = w.vm.withSourcedOptions(field)
		expect(rendered.type).toBe('enum')
		expect(rendered.options).toEqual([{ label: 'Acme', value: 'c-1' }, { label: 'Globex', value: 'c-2' }])
	})

	it('a source that gives nothing leaves the field as declared', async () => {
		loadOptionsFrom.mockRejectedValueOnce(new Error('down'))
		const w = mountForm({ fields: [field] })
		await flush()
		expect(w.vm.withSourcedOptions(field)).toBe(field)
	})

	it('an array field is drawn as a multiple select', async () => {
		loadOptionsFrom.mockResolvedValueOnce([{ id: 'c-1', label: 'Acme' }])
		const many = { ...field, key: 'clients', type: 'array' }
		const w = mountForm({ fields: [many] })
		await flush()
		expect(w.vm.withSourcedOptions(many).multiple).toBe(true)
	})

	it('reads the source again when an answer it names changes', async () => {
		loadOptionsFrom.mockResolvedValue([{ id: 'c-1', label: 'Acme' }])
		const dependent = { key: 'contact', type: 'string', label: 'Contact', optionsFrom: { url: '/x', params: { client: '@answer.client' } } }
		const w = mountForm({ fields: [field, dependent] })
		await flush()
		loadOptionsFrom.mockClear()
		w.vm.formData.client = 'c-2'
		await flush()
		expect(loadOptionsFrom).toHaveBeenCalledWith({ url: '/x', params: { client: 'c-2' } })
	})
})
