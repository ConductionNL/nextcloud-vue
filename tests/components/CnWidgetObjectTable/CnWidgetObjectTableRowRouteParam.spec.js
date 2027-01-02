/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `rowRouteParam`: a row fills the route param the detail route names, for a
 * route whose param is not called `id` (buildiq's `VirtualAppDetail` takes
 * `objectId`).
 *
 * @spec openspec/specs/object-table/spec.md#requirement-a-row-can-fill-a-named-route-param
 */
import { shallowMount } from '@vue/test-utils'

jest.mock('../../../src/store/useObjectStore.js', () => ({
	useObjectStore: jest.fn(() => ({
		objects: {},
		loading: {},
		errors: {},
		pagination: {},
		registerObjectType: jest.fn(),
		fetchCollection: jest.fn(() => Promise.resolve([])),
	})),
}))

const CnWidgetObjectTable = require('../../../src/components/CnWidgetObjectTable/CnWidgetObjectTable.vue').default

function rowRoute(propsData) {
	const wrapper = shallowMount(CnWidgetObjectTable, { propsData })
	return wrapper.findComponent({ name: 'CnDataTable' }).props('rowClickRoute')
}

describe('object-table rowRouteParam', () => {
	it('fills the named route param with the row id', () => {
		const fn = rowRoute({ rowRoute: 'VirtualAppDetail', rowRouteParam: 'objectId' })
		expect(fn({ id: 'app-4' })).toEqual({ name: 'VirtualAppDetail', params: { objectId: 'app-4' } })
		expect(fn({ '@self': { id: 'app-5' } })).toEqual({ name: 'VirtualAppDetail', params: { objectId: 'app-5' } })
	})

	it('fills `id` without rowRouteParam', () => {
		const fn = rowRoute({ rowRoute: 'CaseDetail' })
		expect(fn({ id: 'case-9' })).toEqual({ name: 'CaseDetail', params: { id: 'case-9' } })
	})

	it('combines with rowIdField', () => {
		const fn = rowRoute({ rowRoute: 'CaseDetail', rowIdField: 'case', rowRouteParam: 'caseId' })
		expect(fn({ id: 'pay-1', case: 'case-9' })).toEqual({ name: 'CaseDetail', params: { caseId: 'case-9' } })
		expect(fn({ id: 'pay-2' })).toBeNull()
	})

	it('does not pass rowRouteParam on to the data table', () => {
		const wrapper = shallowMount(CnWidgetObjectTable, { propsData: { rowRoute: 'X', rowRouteParam: 'objectId' } })
		expect(wrapper.findComponent({ name: 'CnDataTable' }).attributes('rowrouteparam')).toBeUndefined()
	})
})
