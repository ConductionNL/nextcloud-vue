/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A form page `lines` field: rows of its own sub-fields, added and removed,
 * sent as an array of objects, validated per row and filled from a record.
 *
 * @spec openspec/changes/form-page-lines-field/specs/manifest-form-logic/spec.md
 */
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn() },
}))

import axios from '@nextcloud/axios'
import { flush, mountForm, stubs } from '../support/formPageHarness.js'

const SIGNERS = {
	key: 'signers',
	label: 'Signers',
	type: 'lines',
	addLabel: 'Add signer',
	fields: [
		{ key: 'name', label: 'Name', type: 'string', validation: { required: true } },
		{ key: 'email', label: 'Email', type: 'string' },
	],
}

const rows = (w) => w.findAll('[data-testid="cn-form-lines-row"]')
const inputsOf = (row) => row.findAll('input.nc-textfield-stub')

/**
 * Mount a form that posts to an endpoint.
 *
 * @param {object} field The lines field.
 * @param {object} props Props over the defaults.
 * @return {object} The wrapper.
 */
function mountLines(field = SIGNERS, props = {}) {
	return mountForm({ fields: [field], submitHandler: '', submitEndpoint: '/api/sign', ...props })
}

describe('CnFormPage lines field', () => {
	beforeEach(() => {
		axios.post.mockReset()
		axios.post.mockResolvedValue({ data: {} })
	})

	it('opens with one empty row of the sub-fields, an Add button and a disabled Remove', () => {
		const w = mountLines()
		expect(rows(w)).toHaveLength(1)
		expect(inputsOf(rows(w)[0])).toHaveLength(2)
		expect(w.get('[data-testid="cn-form-lines-add"]').text()).toBe('Add signer')
		expect(w.get('[data-testid="cn-form-lines-remove"]').attributes('disabled')).toBeDefined()
		expect(w.vm.formData.signers).toEqual([{}])
		expect(w.vm.dirty).toBe(false)
	})

	it('opens with minItems rows and keeps Remove disabled at that count', async () => {
		const w = mountLines({ ...SIGNERS, minItems: 2 })
		expect(rows(w)).toHaveLength(2)
		w.findAll('[data-testid="cn-form-lines-remove"]').forEach((b) => expect(b.attributes('disabled')).toBeDefined())
		await w.get('[data-testid="cn-form-lines-add"]').trigger('click')
		expect(rows(w)).toHaveLength(3)
		w.findAll('[data-testid="cn-form-lines-remove"]').forEach((b) => expect(b.attributes('disabled')).toBeUndefined())
	})

	it('disables Add once maxItems rows are shown', async () => {
		const w = mountLines({ ...SIGNERS, maxItems: 2 })
		const add = () => w.get('[data-testid="cn-form-lines-add"]')
		expect(add().attributes('disabled')).toBeUndefined()
		await add().trigger('click')
		expect(rows(w)).toHaveLength(2)
		expect(add().attributes('disabled')).toBeDefined()
	})

	it('sends the rows as an array of objects in the order shown', async () => {
		const w = mountLines()
		await w.get('[data-testid="cn-form-lines-add"]').trigger('click')
		await w.get('[data-testid="cn-form-lines-add"]').trigger('click')
		const fill = async (index, name) => inputsOf(rows(w)[index])[0].setValue(name)
		await fill(0, 'Anna')
		await fill(1, 'Bram')
		await fill(2, 'Cor')
		await inputsOf(rows(w)[2])[1].setValue('cor@example.org')
		// Remove the middle row: the others keep their order.
		await w.findAll('[data-testid="cn-form-lines-remove"]')[1].trigger('click')
		expect(rows(w)).toHaveLength(2)

		await w.find('form').trigger('submit')
		await flush()
		expect(axios.post).toHaveBeenCalledWith('/api/sign', {
			signers: [{ name: 'Anna' }, { name: 'Cor', email: 'cor@example.org' }],
		})
	})

	it('blocks submit on an empty required sub-field and shows the error on that row', async () => {
		const w = mountLines()
		await w.get('[data-testid="cn-form-lines-add"]').trigger('click')
		await inputsOf(rows(w)[0])[0].setValue('Anna')

		await w.find('form').trigger('submit')
		await flush()
		expect(axios.post).not.toHaveBeenCalled()
		expect(w.vm.fieldErrors.signers).toBe('Row 2: Name is required.')
		expect(w.get('.cn-form-page__field-error').text()).toBe('Row 2: Name is required.')
		// The error sits on the second row's name input, not on the first row's.
		expect(w.vm.lineErrors.signers).toEqual([{}, { name: 'This field is required' }])
		const nameInputs = w.findAllComponents(stubs.NcTextField).filter((_, i) => i % 2 === 0)
		expect(nameInputs[0].props('helperText')).toBeUndefined()
		expect(nameInputs[1].props('error')).toBe(true)
		expect(nameInputs[1].props('helperText')).toBe('This field is required')

		// Filling the cell clears the error, and submit goes through.
		await inputsOf(rows(w)[1])[0].setValue('Bram')
		expect(w.vm.fieldErrors.signers).toBeUndefined()
		await w.find('form').trigger('submit')
		await flush()
		expect(axios.post).toHaveBeenCalledWith('/api/sign', { signers: [{ name: 'Anna' }, { name: 'Bram' }] })
	})

	it('fills one row per entry of the record it edits', () => {
		const w = mountLines(SIGNERS, {
			initialValue: { signers: [{ name: 'Anna', email: 'anna@example.org' }, { name: 'Bram' }] },
		})
		expect(rows(w)).toHaveLength(2)
		expect(inputsOf(rows(w)[0]).map((i) => i.element.value)).toEqual(['Anna', 'anna@example.org'])
		expect(inputsOf(rows(w)[1]).map((i) => i.element.value)).toEqual(['Bram', ''])
		expect(w.vm.dirty).toBe(false)
	})

	it('fills the rows from a record loaded from loadEndpoint', async () => {
		axios.get.mockResolvedValueOnce({ data: { id: 'r-1', signers: [{ name: 'Anna' }, { name: 'Bram' }, { name: 'Cor' }] } })
		const w = mountLines(SIGNERS, { loadEndpoint: '/apps/demo/api/request' })
		await flush()
		await flush()
		expect(rows(w)).toHaveLength(3)
		expect(inputsOf(rows(w)[2])[0].element.value).toBe('Cor')
	})
})
