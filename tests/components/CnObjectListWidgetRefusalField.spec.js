/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A refused create or edit in the list's form lands under the field the
 * refusal names; a refusal that names none stays the form's own message.
 *
 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-refused-save-names-its-field
 */
import CnObjectListWidget from '../../src/components/CnObjectListWidget/CnObjectListWidget.vue'
import { refusalFieldErrors } from '../../src/utils/fieldErrors.js'

const refused = (data) => Object.assign(new Error('Request failed with status code 422'), { response: { status: 422, data } })

const dialog = () => ({ setValidationErrors: jest.fn(), setResult: jest.fn() })

function show(e) {
	const createDialog = dialog()
	CnObjectListWidget.methods.showSaveRefusal.call({ $refs: { createDialog } }, e)
	return createDialog
}

describe('refusalFieldErrors', () => {
	it('reads a hook refusal that names its property', () => {
		expect(refusalFieldErrors({ error: 'Taken', errors: { message: 'This case type already has a status called X', property: 'name', codes: ['statusType.nameTaken'] } }))
			.toEqual({ name: 'This case type already has a status called X' })
	})

	it('reads a fields map', () => {
		expect(refusalFieldErrors({ errors: { fields: { title: 'Title is required' } } })).toEqual({ title: 'Title is required' })
	})

	it('reads a validation list, keyed by the first path segment', () => {
		expect(refusalFieldErrors({ errors: [{ property: 'address.postcode', message: 'Not a postcode' }] })).toEqual({ address: 'Not a postcode' })
	})

	it('answers nothing for a refusal without a field', () => {
		expect(refusalFieldErrors({ error: 'No', errors: { message: 'No', codes: ['x'] } })).toEqual({})
		expect(refusalFieldErrors(null)).toEqual({})
		expect(refusalFieldErrors({ errors: 'flat string' })).toEqual({})
	})
})

describe('CnObjectListWidget showSaveRefusal', () => {
	it('puts a named refusal under its field and keeps the message as the form note', () => {
		const d = show(refused({ error: 'Status taken', errors: { message: 'Status taken', property: 'name' } }))
		expect(d.setValidationErrors).toHaveBeenCalledWith({ name: 'Status taken' }, 'Status taken')
		expect(d.setResult).not.toHaveBeenCalled()
	})

	it('shows a refusal without a field as the form result, in the server\'s words', () => {
		const d = show(refused({ message: 'A case type keeps one final status' }))
		expect(d.setResult).toHaveBeenCalledWith({ error: 'A case type keeps one final status' })
		expect(d.setValidationErrors).not.toHaveBeenCalled()
	})

	it('falls back to the transport message when the server says nothing', () => {
		const d = show(new Error('Network Error'))
		expect(d.setResult).toHaveBeenCalledWith({ error: 'Network Error' })
	})
})
