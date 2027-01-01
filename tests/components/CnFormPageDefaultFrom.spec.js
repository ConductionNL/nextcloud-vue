/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/form-page-field-logic/specs/manifest-form-logic/spec.md#requirement-a-field-starts-from-a-value-computed-by-an-endpoint
 */
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn() },
}))

import axios from '@nextcloud/axios'
import { flush, mountForm } from '../support/formPageHarness.js'

describe('CnFormPage defaultFrom', () => {
	beforeEach(() => axios.get.mockReset())

	it('fills an empty field with the value the endpoint returns', async () => {
		axios.get.mockResolvedValueOnce({ data: { value: 'INV-0042' } })
		const w = mountForm({ fields: [{ key: 'number', type: 'string', label: 'Number', defaultFrom: '/api/next-number' }] })
		await flush()
		expect(axios.get).toHaveBeenCalledWith('/api/next-number')
		expect(w.vm.formData.number).toBe('INV-0042')
		expect(w.vm.dirty).toBe(false)
	})

	it('takes a plain body as the value', async () => {
		axios.get.mockResolvedValueOnce({ data: 7 })
		const w = mountForm({ fields: [{ key: 'count', type: 'number', label: 'Count', defaultFrom: '/api/count' }] })
		await flush()
		expect(w.vm.formData.count).toBe(7)
	})

	it('leaves a field that already has a value alone', async () => {
		const w = mountForm({ fields: [{ key: 'number', type: 'string', label: 'Number', defaultFrom: '/api/next-number' }], initialValue: { number: 'KEEP' } })
		await flush()
		expect(axios.get).not.toHaveBeenCalled()
		expect(w.vm.formData.number).toBe('KEEP')
	})

	it('a failed request leaves the field empty', async () => {
		axios.get.mockRejectedValueOnce(new Error('down'))
		const w = mountForm({ fields: [{ key: 'number', type: 'string', label: 'Number', defaultFrom: '/api/next-number' }] })
		await flush()
		expect(w.vm.formData.number ?? '').toBe('')
	})
})
