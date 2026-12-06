/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Change a field offers an enum's options in the reader's language: the
 * schema's labels go through the page's translator, the values stay raw.
 */

import { bulkFieldsOf, formFieldOf } from '../../src/components/CnBulkEditDialog/bulkEdit.js'

const SCHEMA = {
	properties: {
		priority: { type: 'string', title: 'Priority', enum: ['low', 'high'], 'x-enum-labels': { low: 'Low', high: 'High' } },
	},
}
const nl = { Priority: 'Prioriteit', Low: 'Laag', High: 'Hoog' }
const translate = (key) => nl[key] || key

describe('bulk edit enum options', () => {
	it('translates the option labels with the page translator', () => {
		const [field] = bulkFieldsOf(SCHEMA, ['priority'], translate)
		expect(field.label).toBe('Prioriteit')
		expect(field.enum).toEqual([{ value: 'low', label: 'Laag' }, { value: 'high', label: 'Hoog' }])
	})

	it('keeps the English labels without a translator', () => {
		const [field] = bulkFieldsOf(SCHEMA, ['priority'])
		expect(field.enum).toEqual([{ value: 'low', label: 'Low' }, { value: 'high', label: 'High' }])
	})

	it('translates the raw value when the schema has no label for it', () => {
		const field = formFieldOf({ key: 'kind', label: 'Kind', enum: ['High'], enumLabels: null }, translate)
		expect(field.enum).toEqual([{ value: 'High', label: 'Hoog' }])
	})
})
