/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Tests for the per-column sort and filter helpers behind table headers.
 */

import {
	clearedColumnFilterParams,
	columnFilterDef,
	columnFilterParams,
	columnFilterState,
	isColumnFilterActive,
	isColumnSortable,
} from '../../src/utils/columnFilters.js'
import { facetFilterParams, MISSING_VALUE } from '../../src/utils/facets.js'
import { buildQueryString } from '../../src/utils/headers.js'

const schema = {
	properties: {
		title: { type: 'string', title: 'Title' },
		status: { type: 'string', enum: ['open', 'won'], 'x-enum-labels': { open: 'Open', won: 'Won' } },
		active: { type: 'boolean' },
		value: { type: 'number' },
		closeDate: { type: 'string', format: 'date' },
		createdAt: { type: 'string', format: 'date-time' },
		client: { type: 'string', $ref: '#/components/schemas/client' },
		address: { type: 'object' },
	},
}

describe('isColumnSortable', () => {
	it('sorts an object-form manifest column backed by a property, with no flag', () => {
		expect(isColumnSortable({ key: 'title', label: 'Title' }, schema)).toBe(true)
	})

	it('honours sortable: false', () => {
		expect(isColumnSortable({ key: 'title', sortable: false }, schema)).toBe(false)
	})

	it('keeps a widget column without a backing property unsortable', () => {
		expect(isColumnSortable({ key: 'openDeals', widget: 'badge' }, schema)).toBe(false)
	})

	it('keeps a computed column unsortable even when its key matches a property', () => {
		expect(isColumnSortable({ key: 'value', aggregate: { schema: 'lead' } }, schema)).toBe(false)
	})

	it('keeps an object property unsortable', () => {
		expect(isColumnSortable({ key: 'address' }, schema)).toBe(false)
	})

	it('without a schema, only an explicit flag sorts', () => {
		expect(isColumnSortable({ key: 'title' }, null)).toBe(false)
		expect(isColumnSortable({ key: 'title', sortable: true }, null)).toBe(true)
	})
})

describe('columnFilterDef', () => {
	it('picks the control from the property', () => {
		expect(columnFilterDef({ key: 'status' }, schema)).toMatchObject({ kind: 'enum', options: [{ value: 'open', label: 'Open' }, { value: 'won', label: 'Won' }] })
		expect(columnFilterDef({ key: 'active' }, schema).kind).toBe('boolean')
		expect(columnFilterDef({ key: 'value' }, schema).kind).toBe('number')
		expect(columnFilterDef({ key: 'closeDate' }, schema)).toMatchObject({ kind: 'date', dateTime: false })
		expect(columnFilterDef({ key: 'createdAt' }, schema)).toMatchObject({ kind: 'date', dateTime: true })
		expect(columnFilterDef({ key: 'title' }, schema).kind).toBe('string')
		expect(columnFilterDef({ key: 'client' }, schema)).toMatchObject({ kind: 'reference', reference: { schema: 'client' } })
	})

	it('labels a column enum with the column\'s own enumLabels', () => {
		const column = { key: 'classification', enum: ['open', 'internal'], enumLabels: { open: 'Public', internal: 'Internal' } }
		expect(columnFilterDef(column, { properties: {} })).toMatchObject({ kind: 'enum', options: [{ value: 'open', label: 'Public' }, { value: 'internal', label: 'Internal' }] })
		expect(columnFilterDef({ key: 'classification', enum: ['open'] }, { properties: {} }).options).toEqual([{ value: 'open', label: 'open' }])
	})

	it('reads an fkResolve column as a reference to its widget target', () => {
		const def = columnFilterDef({ key: 'category', widget: 'fkResolve', widgetProps: { register: 'pipelinq', schema: 'category', labelField: 'name' } }, { properties: { category: { type: 'string' } } })
		expect(def).toMatchObject({ kind: 'reference', reference: { register: 'pipelinq', schema: 'category', labelField: 'name' } })
	})

	it('is off for filterable: false, a computed column and a column with nothing behind it', () => {
		expect(columnFilterDef({ key: 'status', filterable: false }, schema)).toBeNull()
		expect(columnFilterDef({ key: 'value', aggregate: {} }, schema)).toBeNull()
		expect(columnFilterDef({ key: 'openDeals' }, schema)).toBeNull()
		expect(columnFilterDef({ key: 'address' }, schema)).toBeNull()
	})

	it('filters a badge column by its colour map even without a property', () => {
		expect(columnFilterDef({ key: 'stage', widget: 'badge', widgetProps: { colorMap: { new: 'x', done: 'y' } } }, null))
			.toMatchObject({ kind: 'enum', options: [{ value: 'new' }, { value: 'done' }] })
	})
})

describe('state and parameters', () => {
	const range = columnFilterDef({ key: 'value' }, schema)
	const enumDef = columnFilterDef({ key: 'status' }, schema)
	const dateTime = columnFilterDef({ key: 'createdAt' }, schema)

	it('writes the same parameters the sidebar sends', () => {
		expect(columnFilterParams(enumDef, { values: ['open', 'won'] })).toEqual({ status: ['open', 'won'] })
		expect(columnFilterParams(range, { from: '10', to: '' })).toEqual({ 'value[gte]': ['10'], 'value[lte]': [] })
		expect(columnFilterParams(columnFilterDef({ key: 'active' }, schema), { value: '' })).toEqual({ active: [] })
		expect(columnFilterParams(columnFilterDef({ key: 'title' }, schema), { value: ' Acme ' })).toEqual({ 'title[like]': ['Acme'] })
	})

	it('queries a date-time column up to the end of the picked day, and shows the date back', () => {
		const params = columnFilterParams(dateTime, { from: '2026-10-01', to: '2026-10-06' })
		expect(params).toEqual({ 'createdAt[gte]': ['2026-10-01'], 'createdAt[lte]': ['2026-10-06T23:59:59'] })
		expect(columnFilterState(dateTime, params)).toEqual({ from: '2026-10-01', to: '2026-10-06' })
	})

	it('reads state back from the active filters, including scalars from a route query', () => {
		expect(columnFilterState(enumDef, { status: 'open' })).toEqual({ values: ['open'] })
		expect(columnFilterState(range, { 'value[gte]': ['5'] })).toEqual({ from: '5', to: '' })
		expect(isColumnFilterActive(range, { 'value[lte]': ['9'] })).toBe(true)
		expect(isColumnFilterActive(enumDef, { status: [] })).toBe(false)
	})

	it('clears every key a column owns', () => {
		expect(clearedColumnFilterParams(range)).toEqual({ 'value[gte]': [], 'value[lte]': [] })
	})
})

/**
 * @spec openspec/changes/archive/2026-12-05-header-filter-contains/specs/cn-data-table/spec.md#requirement-a-text-header-filter-matches-on-contains
 */
describe('text filter: contains through OpenRegister [like]', () => {
	const text = columnFilterDef({ key: 'title' }, schema)

	it('writes the trimmed term under title[like], and clears it when empty', () => {
		expect(columnFilterParams(text, { value: ' acme ' })).toEqual({ 'title[like]': ['acme'] })
		expect(columnFilterParams(text, { value: '   ' })).toEqual({ 'title[like]': [] })
		expect(clearedColumnFilterParams(text)).toEqual({ 'title[like]': [] })
	})

	it('reads its state from title[like] only, so an exact sidebar filter is not the header\'s', () => {
		expect(columnFilterState(text, { 'title[like]': ['acme'] })).toEqual({ value: 'acme' })
		expect(isColumnFilterActive(text, { 'title[like]': 'acme' })).toBe(true)
		expect(columnFilterState(text, { title: ['Acme'] })).toEqual({ value: '' })
		expect(isColumnFilterActive(text, { title: ['Acme'] })).toBe(false)
	})

	it('goes out as OpenRegister reads it, the raw term encoded and no wildcard added', () => {
		const params = columnFilterParams(text, { value: '50% off' })
		// useListView unwraps a single value to a scalar before the request.
		expect(buildQueryString({ 'title[like]': params['title[like]'][0] })).toBe('?title%5Blike%5D=50%25+off')
		expect(buildQueryString({ 'title[like]': ['a', 'b'] })).toBe('?title%5Blike%5D%5B%5D=a&title%5Blike%5D%5B%5D=b')
	})
})

// Audit G2 (7 October 2026): manifest index pages whose schema did not
// resolve had sorting but no header filters. Without a schema the column's
// own hints decide, and a plain key falls back to a text filter on contains.
describe('a table without a schema', () => {
	it('gives a plain column a text filter on contains', () => {
		const def = columnFilterDef({ key: 'name', label: 'Name' }, null)
		expect(def).toMatchObject({ kind: 'string', label: 'Name' })
		expect(columnFilterParams(def, { value: 'acme' })).toEqual({ 'name[like]': ['acme'] })
	})

	it('reads the column type and format when the column carries them', () => {
		expect(columnFilterDef({ key: 'unitPrice', type: 'number' }, null).kind).toBe('number')
		expect(columnFilterDef({ key: 'active', type: 'boolean' }, null).kind).toBe('boolean')
		expect(columnFilterDef({ key: 'created', format: 'date-time' }, null)).toMatchObject({ kind: 'date', dateTime: true })
		expect(columnFilterDef({ key: 'due', type: 'date' }, undefined)).toMatchObject({ kind: 'date', dateTime: false })
	})

	it('filters an fkResolve column as a reference', () => {
		const def = columnFilterDef({ key: 'category', widget: 'fkResolve', widgetProps: { register: 'pipelinq', schema: 'productCategory', labelField: 'name' } }, null)
		expect(def).toMatchObject({ kind: 'reference', reference: { register: 'pipelinq', schema: 'productCategory' } })
	})

	it('treats a schema without properties as no schema', () => {
		expect(columnFilterDef({ key: 'name' }, { title: 'Product' }).kind).toBe('string')
	})

	it('gives no filter to a path, a metadata field, a computed column or an opt-out', () => {
		expect(columnFilterDef({ key: 'client.name' }, null)).toBeNull()
		expect(columnFilterDef({ key: '@self.created' }, null)).toBeNull()
		expect(columnFilterDef({ key: '_id' }, null)).toBeNull()
		expect(columnFilterDef({ key: 'openDeals', aggregate: {} }, null)).toBeNull()
		expect(columnFilterDef({ key: 'name', filterable: false }, null)).toBeNull()
	})
})

// pipelinq lead-management scenario 16: the Owner column offers "Unassigned".
describe('a column that asks for a "no value" choice (filterEmpty)', () => {
	const owner = columnFilterDef({ key: 'assignee', label: 'Owner', filterEmpty: 'Unassigned' }, { properties: { assignee: { type: 'string' } } })
	const status = columnFilterDef({ key: 'status', filterEmpty: 'No status' }, schema)

	it('adds the choice to a text, list or reference filter, and to nothing else', () => {
		expect(owner).toMatchObject({ kind: 'string', emptyLabel: 'Unassigned' })
		expect(status.emptyLabel).toBe('No status')
		expect(columnFilterDef({ key: 'client', filterEmpty: 'No client' }, schema).emptyLabel).toBe('No client')
		expect(columnFilterDef({ key: 'value', filterEmpty: 'None' }, schema).emptyLabel).toBeUndefined()
		expect(columnFilterDef({ key: 'active', filterEmpty: 'None' }, schema).emptyLabel).toBeUndefined()
		expect(columnFilterDef({ key: 'title', filterEmpty: '  ' }, schema).emptyLabel).toBeUndefined()
		expect(columnFilterDef({ key: 'title' }, schema).emptyLabel).toBeUndefined()
	})

	it('asks for the facet sidebar\'s missing value, clearing the term, and back', () => {
		expect(columnFilterParams(owner, { value: 'jan', empty: true })).toEqual({ 'assignee[like]': [], assignee: [MISSING_VALUE] })
		expect(columnFilterParams(owner, { value: 'jan' })).toEqual({ 'assignee[like]': ['jan'], assignee: [] })
		expect(columnFilterParams(status, { values: ['open'], empty: true })).toEqual({ status: [MISSING_VALUE] })
		expect(columnFilterParams(status, { values: ['open'], empty: false })).toEqual({ status: ['open'] })
		// The list sends it the way the sidebar's "no value" goes out.
		expect(facetFilterParams('assignee', [MISSING_VALUE])).toEqual({ assignee_isnull: 'true' })
	})

	it('reads the choice back, counts it as active and clears it', () => {
		const filters = { assignee: [MISSING_VALUE] }
		expect(columnFilterState(owner, filters)).toEqual({ value: '', empty: true })
		expect(columnFilterState(owner, { 'assignee[like]': ['jan'] })).toEqual({ value: 'jan', empty: false })
		expect(columnFilterState(status, { status: ['open', MISSING_VALUE] })).toEqual({ values: ['open'], empty: true })
		expect(isColumnFilterActive(owner, filters)).toBe(true)
		expect(clearedColumnFilterParams(owner)).toEqual({ 'assignee[like]': [], assignee: [] })
		expect(clearedColumnFilterParams(status)).toEqual({ status: [] })
	})
})
