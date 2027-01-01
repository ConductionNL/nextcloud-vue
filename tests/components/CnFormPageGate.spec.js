/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/form-page-field-logic/specs/manifest-form-logic/spec.md#requirement-a-consent-field-gates-the-submit
 */
import { flush, mountForm } from '../support/formPageHarness.js'

const fields = [
	{ key: 'name', type: 'string', label: 'Name' },
	{ key: 'consent', type: 'boolean', label: 'I agree to the terms', gate: true },
]

describe('CnFormPage consent gate', () => {
	it('holds the submit while the consent field is not ticked, with its label as the reason', () => {
		const w = mountForm({ fields })
		const submit = w.get('button[type="submit"]')
		expect(submit.attributes('disabled')).toBeDefined()
		expect(submit.attributes('title')).toBe('I agree to the terms')
		expect(submit.attributes('aria-describedby')).toBeUndefined()
	})

	it('does not submit on Enter while the gate is open', async () => {
		const handler = jest.fn()
		const w = mountForm({ fields, submitHandler: 'h', customComponents: { h: handler } })
		await w.find('form').trigger('submit')
		await flush()
		expect(handler).not.toHaveBeenCalled()
	})

	it('submits once the consent field is ticked', async () => {
		const handler = jest.fn()
		const w = mountForm({ fields, submitHandler: 'h', customComponents: { h: handler } })
		w.vm.updateField('consent', true)
		await w.vm.$nextTick()
		expect(w.get('button[type="submit"]').attributes('disabled')).toBeUndefined()
		await w.find('form').trigger('submit')
		await flush()
		expect(handler).toHaveBeenCalled()
		expect(handler.mock.calls[0][0].consent).toBe(true)
	})

	it('a gate hidden by its condition holds nothing', () => {
		const hidden = [
			{ key: 'kind', type: 'string', label: 'Kind' },
			{ key: 'consent', type: 'boolean', label: 'I agree', gate: true, visibleWhen: { field: 'kind', op: 'eq', value: 'person' } },
		]
		const w = mountForm({ fields: hidden })
		expect(w.get('button[type="submit"]').attributes('disabled')).toBeUndefined()
	})

	it('the gate message wins over the label', () => {
		const w = mountForm({ fields: [{ key: 'c', type: 'boolean', label: 'C', gate: true, gateMessage: 'Accept the privacy statement first' }] })
		expect(w.get('button[type="submit"]').attributes('title')).toBe('Accept the privacy statement first')
	})
})
