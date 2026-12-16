/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The schema helpers take `options.language` for a property's `titles` entry,
 * and use the reader's Nextcloud language without it (nextcloud-vue#2843).
 *
 * @spec openspec/specs/schema-titles-per-language/spec.md
 */
jest.mock('@nextcloud/l10n', () => {
	const actual = jest.requireActual('@nextcloud/l10n')
	return { ...actual, getLanguage: () => 'en' }
})

const { columnsFromSchema, fieldsFromSchema, filtersFromSchema } = require('../../src/utils/schema.js')

const SCHEMA = {
	type: 'object',
	properties: {
		einddatum: { type: 'string', format: 'date', title: 'End date', titles: { nl: 'Einddatum', en: 'End date' }, facetable: true },
		status: { type: 'string', enum: ['open', 'closed'], title: 'Status', facetable: true },
	},
}

const label = (list, key) => list.find((entry) => entry.key === key).label

describe('schema helpers: options.language picks the titles entry (#2843)', () => {
	it('columnsFromSchema names a column in the given language, base language included', () => {
		expect(label(columnsFromSchema(SCHEMA, { language: 'nl' }), 'einddatum')).toBe('Einddatum')
		expect(label(columnsFromSchema(SCHEMA, { language: 'nl_BE' }), 'einddatum')).toBe('Einddatum')
		expect(label(columnsFromSchema(SCHEMA, { language: 'nl' }), 'status')).toBe('Status')
	})

	it('fieldsFromSchema names a field in the given language', () => {
		expect(label(fieldsFromSchema(SCHEMA, { language: 'nl', isAdmin: true }), 'einddatum')).toBe('Einddatum')
	})

	it('filtersFromSchema names a filter in the given language', () => {
		expect(label(filtersFromSchema(SCHEMA, { language: 'nl-BE' }), 'einddatum')).toBe('Einddatum')
	})

	it('without options.language the reader\'s language is used, and translate still applies after', () => {
		expect(label(columnsFromSchema(SCHEMA), 'einddatum')).toBe('End date')
		expect(label(columnsFromSchema(SCHEMA, { language: 'de', translate: (s) => `[${s}]` }), 'einddatum')).toBe('[End date]')
	})
})
