// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2027 Conduction B.V.

import { settableSchemaFields } from '../../src/utils/bulkEditFields.js'

describe('settableSchemaFields', () => {
	it('offers single plain values in form order, unordered ones last', () => {
		const schema = {
			properties: {
				note: { type: 'string' },
				status: { type: 'string', enum: ['open', 'closed'], order: 2 },
				amount: { type: ['number', 'null'], order: 1 },
				urgent: { type: 'boolean' },
			},
		}
		expect(settableSchemaFields(schema)).toEqual(['amount', 'status', 'note', 'urgent'])
	})

	it('leaves out read-only, hidden, immutable, relation, list, object and per-row values', () => {
		const schema = {
			properties: {
				locked: { type: 'string', readOnly: true },
				hidden: { type: 'string', hideOnForm: true },
				fixed: { type: 'string', immutable: true },
				owner: { type: 'string', $ref: '#/person' },
				parent: { type: 'string', relation: 'parent' },
				tags: { type: 'array', items: { type: 'string' } },
				address: { type: 'object' },
				id: { type: 'string', format: 'uuid' },
				mail: { type: 'string', format: 'email' },
				title: { type: 'string' },
			},
		}
		expect(settableSchemaFields(schema)).toEqual(['title'])
	})

	it('answers an empty list without a schema or properties', () => {
		expect(settableSchemaFields(null)).toEqual([])
		expect(settableSchemaFields({})).toEqual([])
	})
})
