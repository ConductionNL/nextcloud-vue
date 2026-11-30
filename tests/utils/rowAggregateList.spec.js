/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * fetchRowAggregates with `op: "list"`: the related records' field values
 * of every row, in order, read in one list request.
 */

jest.mock('@nextcloud/router', () => ({
	generateUrl: (p) => `/index.php${p}`,
}))
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn() },
}))

const { mount } = require('@vue/test-utils')
const axios = jest.requireMock('@nextcloud/axios').default
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default
const { fetchRowAggregates, isRowAggregate, listLine, LIST_AGGREGATE_LIMIT } = require('../../src/utils/rowAggregate.js')

const LIST_URL = '/index.php/apps/openregister/api/objects/dossiq/statusType'
const steps = { register: 'dossiq', schema: 'statusType', op: 'list', field: 'name', sort: 'order', where: { caseType: '@self.id' } }

beforeEach(() => {
	axios.get.mockReset()
	axios.post.mockReset()
})

describe('isRowAggregate', () => {
	it('takes a list that names its field, and refuses one that does not', () => {
		expect(isRowAggregate(steps)).toBe(true)
		expect(isRowAggregate({ ...steps, field: undefined })).toBe(false)
	})
})

describe('listLine', () => {
	it('orders by the sort field as numbers and joins the values', () => {
		const line = listLine(steps, [{ name: 'Decided', order: 10 }, { name: 'Received', order: 2 }, { name: '', order: 5 }, { name: 'Check', order: 3 }])
		expect(line).toBe('Received, Check, Decided')
	})

	it('takes its own separator and answers null for nothing', () => {
		expect(listLine({ ...steps, separator: ' > ' }, [{ name: 'A', order: 1 }, { name: 'B', order: 2 }])).toBe('A > B')
		expect(listLine(steps, [])).toBeNull()
	})
})

describe('fetchRowAggregates op list', () => {
	it('asks every row in one list request and splits the answer per row', async () => {
		axios.get.mockResolvedValue({
			data: {
				results: [
					{ caseType: 't1', name: 'Registered', order: 3 },
					{ caseType: 't2', name: 'Received', order: 1 },
					{ caseType: 't1', name: 'Received', order: 1 },
				],
			},
		})

		const out = await fetchRowAggregates({ ...steps, where: { ...steps.where, isFinal: false } }, [{ id: 't1' }, { id: 't2' }, { id: 't3' }, { id: 't1' }])

		expect(axios.get).toHaveBeenCalledTimes(1)
		const [url, { params }] = axios.get.mock.calls[0]
		expect(url).toBe(LIST_URL)
		expect(params).toEqual({ isFinal: false, caseType: ['t1', 't2', 't3'], _limit: LIST_AGGREGATE_LIMIT, '_order[order]': 'asc' })
		expect(out).toEqual([{ value: 'Received, Registered' }, { value: 'Received' }, { value: null }, { value: 'Received, Registered' }])
	})

	it('marks every row failed when the one request fails', async () => {
		const error = new Error('500')
		axios.get.mockRejectedValue(error)

		const out = await fetchRowAggregates(steps, [{ id: 't1' }, { id: 't2' }])

		expect(out).toEqual([{ error }, { error }])
	})

	it('asks each row on its own when the where has no single row link', async () => {
		axios.get.mockImplementation((url, { params }) => Promise.resolve({ data: { results: [{ name: params.owner }] } }))
		const agg = { ...steps, where: { caseType: '@self.id', owner: '@self.owner' } }

		const out = await fetchRowAggregates(agg, [{ id: 't1', owner: 'ann' }, { id: 't2', owner: 'bob' }])

		expect(axios.get).toHaveBeenCalledTimes(2)
		expect(out).toEqual([{ value: 'ann' }, { value: 'bob' }])
	})
})

describe('CnDataTable list column', () => {
	it('fills every row of a list column from one request', async () => {
		axios.get.mockResolvedValue({ data: { results: [{ caseType: 't1', name: 'Received', order: 1 }, { caseType: 't1', name: 'Decided', order: 2 }] } })
		const wrapper = mount(CnDataTable, {
			propsData: {
				rows: [{ id: 't1', title: 'Register' }, { id: 't2', title: 'Deregister' }],
				columns: [{ key: 'title', label: 'Case type' }, { key: 'steps', label: 'Steps', aggregate: steps }],
			},
			stubs: { CnCellRenderer: { props: ['value'], template: '<span class="cell">{{ value }}</span>' } },
		})
		await new Promise((resolve) => setTimeout(resolve))
		await wrapper.vm.$nextTick()

		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(wrapper.vm.aggregateValues.t1.steps).toBe('Received, Decided')
		expect(wrapper.vm.aggregateValues.t2.steps).toBeNull()
	})
})
