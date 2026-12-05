/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An administrator's show-when and required-when annotations on a schema
 * property reach the form field, and the dialog decides them with the same
 * local predicate as the form page.
 *
 * @spec openspec/changes/form-conditions-from-schema/specs/dialog-system/spec.md#requirement-a-property-shows-or-hides-itself-by-another-fields-value
 */
import { conditionHolds, shouldShow } from '../../src/utils/fieldCondition.js'
import { fieldsFromSchema } from '../../src/utils/schema.js'

const COMPLAINT = { field: 'requestType', op: 'eq', value: 'Klacht' }
const SCHEMA = {
	properties: {
		requestType: { type: 'string', title: 'Request type', enum: ['Vraag', 'Klacht'] },
		complaintCategory: {
			type: 'string',
			title: 'Complaint category',
			'x-openregister-visible-when': COMPLAINT,
			'x-openregister-required-when': COMPLAINT,
		},
		remote: {
			type: 'string',
			title: 'Remote',
			'x-openregister-visible-when': { endpoint: '/api/anything', field: 'x' },
		},
	},
}

describe('fieldsFromSchema conditions', () => {
	let warn
	beforeEach(() => {
		warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
	})
	afterEach(() => warn.mockRestore())

	it('emits visibleWhen and requiredWhen from the annotations', () => {
		const field = fieldsFromSchema(SCHEMA).find((f) => f.key === 'complaintCategory')
		expect(field.visibleWhen).toEqual(COMPLAINT)
		expect(field.requiredWhen).toEqual(COMPLAINT)
	})

	it('adds no condition keys to a property without annotations', () => {
		const field = fieldsFromSchema(SCHEMA).find((f) => f.key === 'requestType')
		expect(Object.hasOwn(field, 'visibleWhen')).toBe(false)
		expect(Object.hasOwn(field, 'requiredWhen')).toBe(false)
	})

	it('ignores a schema condition that names an endpoint, with a warning', () => {
		const field = fieldsFromSchema(SCHEMA).find((f) => f.key === 'remote')
		expect(Object.hasOwn(field, 'visibleWhen')).toBe(false)
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('"remote" x-openregister-visible-when names an endpoint or a source'))
	})

	it('lets a manifest override win over the annotation', () => {
		const field = fieldsFromSchema(SCHEMA, { overrides: { complaintCategory: { visibleWhen: { field: 'requestType', equals: 'Vraag' } } } })
			.find((f) => f.key === 'complaintCategory')
		expect(field.visibleWhen).toEqual({ field: 'requestType', equals: 'Vraag' })
	})
})

describe('one predicate for the dialog', () => {
	it('decides the shared { field, op, value } grammar', () => {
		const field = { key: 'complaintCategory', visibleWhen: COMPLAINT }
		expect(shouldShow(field, { requestType: 'Klacht' })).toBe(true)
		expect(shouldShow(field, { requestType: 'Vraag' })).toBe(false)
		expect(shouldShow(field, {})).toBe(false)
		expect(conditionHolds({ field: 'n', op: 'gt', value: 3 }, { n: 5 })).toBe(true)
		expect(conditionHolds({ field: 'n', op: 'in', value: ['a', 'b'] }, { n: 'b' })).toBe(true)
		expect(conditionHolds({ field: 'n', op: 'empty' }, { n: '' })).toBe(true)
	})

	it('reads a bare value as eq', () => {
		expect(conditionHolds({ field: 'requestType', value: 'Klacht' }, { requestType: 'Klacht' })).toBe(true)
		expect(conditionHolds({ field: 'requestType', value: 'Klacht' }, { requestType: 'Vraag' })).toBe(false)
	})

	it('keeps the original shapes working', () => {
		expect(conditionHolds({ field: 'a', equals: 'x' }, { a: 'x' })).toBe(true)
		expect(conditionHolds({ field: 'a', in: ['x', 'y'] }, { a: 'z' })).toBe(false)
		expect(conditionHolds({ field: 'a', notIn: ['x'] }, { a: 'z' })).toBe(true)
		expect(conditionHolds({ field: 'a', truthy: true }, { a: 0 })).toBe(false)
		expect(conditionHolds({ all: [{ field: 'a', equals: 1 }, { field: 'b', op: 'neq', value: 'x' }] }, { a: 1, b: 'y' })).toBe(true)
	})
})
