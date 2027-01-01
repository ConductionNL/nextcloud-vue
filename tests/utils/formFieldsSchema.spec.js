// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

import { schemaFromFormFields } from '../../src/utils/formFieldsSchema.js'
import { fieldsFromSchema } from '../../src/utils/schema.js'

describe('schemaFromFormFields', () => {
	it('builds one property per declared field, in the declared order', () => {
		const schema = schemaFromFormFields([
			{ key: 'name', label: 'Name', required: true },
			{ key: 'count', type: 'integer', description: 'How many' },
			{ key: 'status', enum: ['open', 'closed'], default: 'open' },
		])

		expect(schema).toEqual({
			type: 'object',
			properties: {
				name: { type: 'string', title: 'Name', order: 0 },
				count: { type: 'integer', title: 'count', order: 1, description: 'How many' },
				status: { type: 'string', title: 'status', order: 2, default: 'open', enum: ['open', 'closed'] },
			},
			required: ['name'],
		})
	})

	it('reads an unknown type as a string and keeps format and widget', () => {
		const schema = schemaFromFormFields([{ key: 'note', type: 'textarea', format: 'text', widget: 'code' }])

		expect(schema.properties.note).toEqual({ type: 'string', title: 'note', order: 0, format: 'text', widget: 'code' })
	})

	it('skips entries without a key and keeps the order of the rest', () => {
		const schema = schemaFromFormFields([null, 'name', { label: 'No key' }, { key: '' }, { key: 'b' }, { key: 'a' }])

		expect(Object.keys(schema.properties)).toEqual(['b', 'a'])
		expect(schema.properties.a.order).toBe(1)
	})

	it('answers null when there is no usable field', () => {
		expect(schemaFromFormFields(undefined)).toBeNull()
		expect(schemaFromFormFields({ key: 'x' })).toBeNull()
		expect(schemaFromFormFields([{ label: 'x' }])).toBeNull()
	})
	it('puts an optionsFrom source on the property, and on the items of an array', () => {
		const from = { register: 'filinq', schema: 'base', valueField: 'slug', labelField: 'name' }
		const schema = schemaFromFormFields([
			{ key: 'basis', optionsFrom: from },
			{ key: 'bases', type: 'array', optionsFrom: from },
		])

		expect(schema.properties.basis['x-options-from']).toEqual(from)
		expect(schema.properties.bases.items).toEqual({ type: 'string', 'x-options-from': from })
		expect(schema.properties.bases['x-options-from']).toBeUndefined()
	})

	it('ignores an optionsFrom that names no source', () => {
		const schema = schemaFromFormFields([{ key: 'a', optionsFrom: {} }, { key: 'b', optionsFrom: 'x' }])

		expect(schema.properties.a['x-options-from']).toBeUndefined()
		expect(schema.properties.b['x-options-from']).toBeUndefined()
	})

	it('reads the source back as the field options when the form is built from the schema', () => {
		const from = { register: 'filinq', schema: 'base' }
		const fields = fieldsFromSchema(schemaFromFormFields([{ key: 'bases', type: 'array', optionsFrom: from }]))

		expect(fields.find((field) => field.key === 'bases').optionsFrom).toEqual(from)
	})
})
