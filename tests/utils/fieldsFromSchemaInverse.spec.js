/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * fieldsFromSchema `x-openregister-inverse`: a back-reference OpenRegister
 * derives from another table's foreign key is a relation, not an attribute,
 * so the Data card and the form leave it out (openregister#2181).
 *
 * @spec openspec/specs/schema-utilities/spec.md
 */

jest.mock('@nextcloud/auth', () => ({
	__esModule: true,
	getCurrentUser: jest.fn(() => null),
}))

import { columnsFromSchema, fieldsFromSchema } from '../../src/utils/schema.js'

const backReference = {
	type: 'array',
	items: { $ref: 'competitor-partnerships', inversedBy: 'source_competitor_id' },
	objectConfiguration: { handling: 'related-object' },
	'x-openregister-inverse': true,
}

const schema = {
	properties: {
		name: { type: 'string', title: 'Name' },
		github_stars: { type: 'integer', title: 'GitHub stars' },
		competitor_partnerships_via_source_competitor_id: backReference,
		tags: { type: 'array', items: { type: 'string' } },
	},
}

const keys = (fields) => fields.map((f) => f.key).sort()

describe('fieldsFromSchema — x-openregister-inverse', () => {
	it('leaves a derived back-reference out of the read and the form fields', () => {
		expect(keys(fieldsFromSchema(schema, { includeReadOnly: true }))).toEqual(['github_stars', 'name', 'tags'])
		expect(keys(fieldsFromSchema(schema, { form: true }))).not.toContain('competitor_partnerships_via_source_competitor_id')
	})

	it('shows it when the page includes it or an override un-hides it', () => {
		expect(keys(fieldsFromSchema(schema, { include: ['name', 'competitor_partnerships_via_source_competitor_id'] })))
			.toEqual(['competitor_partnerships_via_source_competitor_id', 'name'])
		expect(keys(fieldsFromSchema(schema, { overrides: { competitor_partnerships_via_source_competitor_id: { hidden: false } } })))
			.toContain('competitor_partnerships_via_source_competitor_id')
	})

	it('keeps an array without the flag', () => {
		const plain = { properties: { related: { ...backReference, 'x-openregister-inverse': undefined } } }
		expect(keys(fieldsFromSchema(plain))).toEqual(['related'])
	})

	it('does not touch list columns', () => {
		expect(columnsFromSchema(schema).map((c) => c.key)).toContain('competitor_partnerships_via_source_competitor_id')
	})
})
