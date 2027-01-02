/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/form-page-lines-field/specs/manifest-form-logic/spec.md
 */
import { emptyRows, isLinesField, minRowsOf, validateLineRows, withLinesRows } from '../../src/utils/formLines.js'

const LINES = {
	key: 'lines',
	type: 'lines',
	fields: [
		{ key: 'product', label: 'Product', type: 'string', validation: { required: true } },
		{ key: 'quantity', label: 'Quantity', type: 'number', validation: { min: 1 } },
		{ key: 'note', label: 'Note', type: 'string', required: true },
	],
}

describe('formLines', () => {
	it('recognises a lines field', () => {
		expect(isLinesField(LINES)).toBe(true)
		expect(isLinesField({ key: 'a', type: 'string' })).toBe(false)
		expect(isLinesField(null)).toBe(false)
	})

	it('keeps at least one row', () => {
		expect(minRowsOf({})).toBe(1)
		expect(minRowsOf({ minItems: 0 })).toBe(1)
		expect(minRowsOf({ minItems: 3 })).toBe(3)
		expect(minRowsOf({ minItems: 'x' })).toBe(1)
		expect(emptyRows(0)).toEqual([{}])
		expect(emptyRows(2)).toEqual([{}, {}])
	})

	it('gives a lines field without an array its minimum rows and keeps an existing array', () => {
		const fields = [LINES, { ...LINES, key: 'other', minItems: 2 }, { key: 'title', type: 'string' }]
		const out = withLinesRows(fields, { lines: [{ product: 'A' }], title: 'T' })
		expect(out).toEqual({ lines: [{ product: 'A' }], other: [{}, {}], title: 'T' })
	})

	it('passes rows whose sub-fields are valid', () => {
		const result = validateLineRows(LINES, [{ product: 'A', quantity: 2, note: 'n' }], (k) => k)
		expect(result).toEqual({ message: null, rows: [{}] })
	})

	it('names the first failing row and sub-field, and keeps every cell error', () => {
		const result = validateLineRows(LINES, [
			{ product: 'A', quantity: 2, note: 'n' },
			{ product: '', quantity: 0, note: '' },
		], (k) => `[${k}]`)
		expect(result.message).toBe('Row 2: [Product] is required.')
		expect(result.rows[0]).toEqual({})
		expect(Object.keys(result.rows[1])).toEqual(['product', 'quantity', 'note'])
		expect(result.rows[1].quantity).toBe('Must be at least 1')
	})

	it('reports a non-required rule by its own message', () => {
		const result = validateLineRows(LINES, [{ product: 'A', quantity: 0, note: 'n' }])
		expect(result.message).toBe('Must be at least 1')
	})

	it('a required lines field with no rows fails', () => {
		expect(validateLineRows({ ...LINES, validation: { required: true } }, []).message).toBe('This field is required')
		expect(validateLineRows(LINES, []).message).toBe(null)
	})
})
