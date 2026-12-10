/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * CnChartWidget `labelResolve` through the shared object store: the slices'
 * referenced objects the store does not hold are read in ONE `_ids` request,
 * and an id that read does not return keeps its own per-id read.
 *
 * @spec openspec/changes/archive/2026-12-06-ref-labels-batched-per-tick/tasks.md#task-3
 */

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: jest.fn((p, params) => {
		let out = p
		for (const [k, v] of Object.entries(params || {})) {
			out = out.replace(`{${k}}`, v)
		}
		return `/nc${out}`
	}),
}))

const mockStore = {
	objects: {},
	objectTypeRegistry: { 'dossiq/statusType': { register: 'dossiq', schema: 'statusType' } },
	registerObjectType: jest.fn(),
	fetchCollectionForOptions: jest.fn(),
	fetchObject: jest.fn(),
}

jest.mock('../../src/store/useObjectStore.js', () => ({
	__esModule: true,
	useObjectStore: () => mockStore,
}))

/* These imports sit BELOW the jest.mock() calls on purpose. */
import axios from '@nextcloud/axios'
import { shallowMount } from '@vue/test-utils'
import CnChartWidget from '../../src/components/CnChartWidget/CnChartWidget.vue'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const GROUPED_URL = '/nc/apps/openregister/api/objects/aggregations/dossiq/case/grouped'

/**
 * Mount a donut grouped by status, the groups answering these keys.
 *
 * @param {string[]} keys The group keys.
 * @return {object} The wrapper.
 */
async function mountGrouped(keys) {
	axios.get.mockImplementation((url) => {
		if (url === GROUPED_URL) {
			return Promise.resolve({ data: { groups: keys.map((key, i) => ({ key, value: 10 - i })) } })
		}
		return Promise.reject(new Error(`unexpected url ${url}`))
	})
	const wrapper = shallowMount(CnChartWidget, {
		propsData: {
			type: 'donut',
			dataSource: {
				register: 'dossiq',
				schema: 'case',
				aggregate: { groupBy: 'status', labelResolve: { schema: 'statusType', labelField: 'name', colorField: 'colour' } },
			},
		},
	})
	await flush()
	await flush()
	await wrapper.vm.$nextTick()
	return wrapper
}

describe('CnChartWidget: labelResolve reads its references in one request', () => {
	beforeEach(() => {
		mockStore.objects = {}
		mockStore.fetchCollectionForOptions.mockReset()
		mockStore.fetchObject.mockReset()
		axios.get.mockReset()
	})

	it('reads every slice it does not hold in one _ids request and no per-id GET', async () => {
		mockStore.objects = { 'dossiq/statusType': { s3: { name: 'Closed', colour: '#000' } } }
		mockStore.fetchCollectionForOptions.mockResolvedValue([
			{ id: 's1', name: 'Open', colour: '#0f0' },
			{ '@self': { id: 's2' }, name: 'In progress' },
		])

		const wrapper = await mountGrouped(['s1', 's2', 's3', 's1'])

		expect(mockStore.fetchCollectionForOptions).toHaveBeenCalledTimes(1)
		expect(mockStore.fetchCollectionForOptions).toHaveBeenCalledWith('dossiq/statusType', { _ids: 's1,s2', _limit: 2 })
		expect(mockStore.fetchObject).not.toHaveBeenCalled()
		expect(wrapper.vm.resolvedLabels.slice(0, 3)).toEqual(['Open', 'In progress', 'Closed'])
		expect(wrapper.vm.effectiveColorMap).toEqual({ Open: '#0f0', Closed: '#000' })
	})

	it('reads an id the batch did not return on its own, and a dangling one reads "Unknown"', async () => {
		mockStore.fetchCollectionForOptions.mockResolvedValue([{ id: 's1', name: 'Open' }])
		mockStore.fetchObject.mockImplementation((type, id) => Promise.resolve(id === 's2' ? { name: 'In progress' } : null))

		const wrapper = await mountGrouped(['s1', 's2', 'gone'])

		expect(mockStore.fetchObject.mock.calls.map((c) => c[1]).sort()).toEqual(['gone', 's2'])
		expect(wrapper.vm.resolvedLabels).toEqual(['Open', 'In progress', 'Unknown'])
	})

	it('keeps the per-id read for a single reference, and when the batch fails', async () => {
		mockStore.fetchObject.mockResolvedValue({ name: 'Open' })
		await mountGrouped(['s1'])
		expect(mockStore.fetchCollectionForOptions).not.toHaveBeenCalled()
		expect(mockStore.fetchObject).toHaveBeenCalledTimes(1)

		mockStore.fetchObject.mockReset()
		mockStore.fetchObject.mockResolvedValue({ name: 'X' })
		mockStore.fetchCollectionForOptions.mockRejectedValue(new Error('down'))
		const wrapper = await mountGrouped(['s1', 's2'])
		expect(mockStore.fetchObject).toHaveBeenCalledTimes(2)
		expect(wrapper.vm.resolvedLabels).toEqual(['X', 'X'])
	})
})
