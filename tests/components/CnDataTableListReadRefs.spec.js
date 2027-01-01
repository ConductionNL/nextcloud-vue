// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2027 Conduction B.V.

/**
 * CnDataTable in self-fetch mode asks its list read for the objects its
 * reference cells point to, and hands them to the object store the cells
 * read, so no second round of reads follows.
 *
 * @spec openspec/changes/object-table-refs-in-list-read/specs/object-table-refs-in-list-read/spec.md
 */

jest.mock('@nextcloud/router', () => ({
	generateUrl: (p) => `/index.php${p}`,
}))
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))

const { mount } = require('@vue/test-utils')
const { createPinia, setActivePinia } = require('pinia')
const axios = jest.requireMock('@nextcloud/axios').default
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default
const { useObjectStore } = require('../../src/store/useObjectStore.js')

const flush = () => new Promise((resolve) => setTimeout(resolve))

const columns = [
	{ key: 'title', label: 'Title' },
	{ key: 'learner', label: 'Learner', widget: 'fkResolve', widgetProps: { register: 'learniq', schema: 'learner-profile', labelField: 'name' } },
]

describe('CnDataTable list read carries the referenced objects', () => {
	beforeEach(() => {
		setActivePinia(createPinia())
		axios.get.mockReset()
	})

	it('asks the named extend beside its own parameters and caches what comes back', async () => {
		axios.get.mockResolvedValue({
			data: {
				results: [{ id: 'e-1', title: 'Week 1', learner: 'u-1', _ref_learner: { id: 'u-1', name: 'Anna' } }],
				total: 1,
			},
		})

		const w = mount(CnDataTable, {
			propsData: { register: 'learniq', schemaId: 'enrolment', columns, fetchParams: { _limit: 7 } },
			stubs: { CnCellRenderer: true },
		})
		await flush()

		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(axios.get.mock.calls[0][1].params).toEqual({ _limit: 7, '_extend[_ref_learner]': 'learner' })
		expect(w.vm.fetchedRows).toEqual([{ id: 'e-1', title: 'Week 1', learner: 'u-1' }])
		const store = useObjectStore()
		const type = Object.keys(store.objects).find((t) => store.objects[t]['u-1'])
		expect(store.objects[type]['u-1'].name).toBe('Anna')
	})

	it('sends its parameters unchanged when no column is a reference', async () => {
		axios.get.mockResolvedValue({ data: { results: [], total: 0 } })

		mount(CnDataTable, {
			propsData: { register: 'learniq', schemaId: 'enrolment', columns: [columns[0]], fetchParams: { _limit: 7 } },
			stubs: { CnCellRenderer: true },
		})
		await flush()

		expect(axios.get.mock.calls[0][1].params).toEqual({ _limit: 7 })
	})
})
