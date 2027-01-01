/**
 * SPDX-License-Identifier: EUPL-1.2
 */
import { filtersToFields } from '../../src/utils/declaredFilters.js'

describe('filtersToFields', () => {
	it('turns each declared filter type into a facetable sidebar field', () => {
		const fields = filtersToFields([
			{ field: 'title', type: 'search', label: 'Name' },
			{ field: 'year', type: 'year' },
			{ field: 'amount', type: 'number-range', label: 'Amount' },
			{ field: 'created', type: 'date-range' },
		])

		expect(fields.title).toEqual({ facetable: true, title: 'Name', type: 'string' })
		expect(fields.year).toEqual({ facetable: true, type: 'integer' })
		expect(fields.amount).toEqual({ facetable: true, title: 'Amount', type: 'number', inputControl: 'range' })
		expect(fields.created).toEqual({ facetable: true, type: 'string', format: 'date', inputControl: 'date-range' })
	})

	it('drops an entry with no field or an unknown type and reads nothing as empty', () => {
		expect(filtersToFields([{ type: 'year' }, { field: 'x', type: 'colour' }, null])).toEqual({})
		expect(filtersToFields(null)).toEqual({})
	})
})
