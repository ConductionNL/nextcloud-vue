// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

import { schemaFromFormFields } from '../../src/utils/formFieldsSchema.js'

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
})
