/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A tab counting its list (`countFrom`) counts again when a list on the page
 * creates, edits or deletes a row, not only after a reload (pipelinq request
 * page, Tasks tab: the count stayed at its old number after a new task).
 */
jest.mock('@nextcloud/router', () => ({
	generateUrl: (path, params = {}) => {
		let out = path
		for (const [key, value] of Object.entries(params)) {
			out = out.replace(`{${key}}`, encodeURIComponent(value))
		}
		return `/index.php${out}`
	},
}))
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}))
jest.mock('../../src/utils/appInstalled.js', () => ({
	__esModule: true,
	isAppInstalled: jest.fn(() => true),
}))
// The tabs join the shared count batch; here they count through the fetchListTotals mock below.
jest.mock('../../src/utils/batchedListCount.js', () => ({
	__esModule: true,
	...jest.requireActual('../../src/utils/batchedListCount.js'),
	sharedListTotals: jest.fn((lists, ctx) => jest.requireMock('../../src/utils/fetchFilterCounts.js').fetchListTotals(lists, ctx)),
}))

jest.mock('../../src/utils/fetchFilterCounts.js', () => {
	const fetchListTotal = jest.fn()
	return {
		__esModule: true,
		fetchListTotal,
		fetchListTotals: jest.fn((lists, ctx) => Promise.all(lists.map(({ register, schema, filter }) => Promise.resolve()
			.then(() => fetchListTotal(register, schema, filter, ctx))
			.catch(() => null)))),
	}
})

const { mount, shallowMount } = require('@vue/test-utils')
const { nextTick } = require('vue')
const axios = jest.requireMock('@nextcloud/axios').default
const { fetchListTotal } = jest.requireMock('../../src/utils/fetchFilterCounts.js')
const CnTabsWidget = require('../../src/components/CnTabsWidget/CnTabsWidget.vue').default
const CnObjectListWidget = require('../../src/components/CnObjectListWidget/CnObjectListWidget.vue').default
const { OBJECTS_CHANGED_EVENT, dispatchObjectsChanged } = require('../../src/utils/objectSignals.js')

const WIDGETS = [
	{ id: 'w-tasks', type: 'object-list', title: 'Tasks', content: { register: 'pipelinq', schema: 'task', filter: { request: '@objectId' } } },
]

async function flush() {
	for (let i = 0; i < 6; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
		await nextTick()
	}
}

function tabText(w) {
	return w.find('[role="tab"]').text().replace(/\s+/g, ' ').trim()
}

describe('CnTabsWidget counts again after a write', () => {
	let total
	beforeEach(() => {
		total = 2
		fetchListTotal.mockReset()
		fetchListTotal.mockImplementation(() => Promise.resolve(total))
	})

	it('recounts when a list announces a change', async () => {
		const w = mount(CnTabsWidget, {
			props: { content: { tabs: [{ widgetId: 'w-tasks', countFrom: 'widget' }] }, availableWidgets: WIDGETS, objectId: 'r-1', objectData: { id: 'r-1' }, register: 'pipelinq', schema: 'request' },
			global: { stubs: { CnDetailWidgetHost: { name: 'CnDetailWidgetHost', props: ['widget'], template: '<div />' } } },
		})
		await flush()
		expect(tabText(w)).toContain('2')
		total = 3
		dispatchObjectsChanged({ register: 'pipelinq', schema: 'task', id: 't-3' })
		await flush()
		expect(fetchListTotal).toHaveBeenCalledTimes(2)
		expect(tabText(w)).toContain('3')
		w.unmount()
		dispatchObjectsChanged({ register: 'pipelinq', schema: 'task' })
		await flush()
		expect(fetchListTotal).toHaveBeenCalledTimes(2)
	})
})

describe('CnObjectListWidget announces its writes', () => {
	let seen
	const listen = (e) => seen.push(e.detail)
	beforeEach(() => {
		seen = []
		window.addEventListener(OBJECTS_CHANGED_EVENT, listen)
		axios.get.mockReset()
		axios.get.mockResolvedValue({ data: { results: [], total: 0 } })
		axios.post.mockReset()
		axios.patch.mockReset()
		axios.delete.mockReset()
	})
	afterEach(() => window.removeEventListener(OBJECTS_CHANGED_EVENT, listen))

	const mountList = () => shallowMount(CnObjectListWidget, {
		propsData: { content: { register: 'pipelinq', schema: 'task', columns: [{ key: 'title', label: 'Title' }] } },
		stubs: { CnDataTable: true, CnFormDialog: true },
	})

	it('after a create', async () => {
		axios.post.mockResolvedValue({ data: { id: 't-9', title: 'New' } })
		const w = mountList()
		await w.vm.onCreateConfirm({ title: 'New' })
		expect(seen).toEqual([{ register: 'pipelinq', schema: 'task', id: 't-9' }])
	})

	it('after an edit that changed something, not after one that did not', async () => {
		axios.patch.mockResolvedValue({ data: {} })
		const w = mountList()
		w.vm.editingRow = { id: 't-1', title: 'Old' }
		await w.vm.onEditConfirm({ id: 't-1', title: 'Old' })
		expect(seen).toEqual([])
		w.vm.editingRow = { id: 't-1', title: 'Old' }
		await w.vm.onEditConfirm({ id: 't-1', title: 'Changed' })
		expect(seen).toEqual([{ register: 'pipelinq', schema: 'task', id: 't-1' }])
	})

	it('after a delete that went through, not after a refused one', async () => {
		const w = mountList()
		w.vm.reportDelete = jest.fn(async () => {})
		axios.delete.mockRejectedValueOnce(new Error('403'))
		await w.vm.deleteRow({ id: 't-1' })
		expect(seen).toEqual([])
		axios.delete.mockResolvedValueOnce({})
		await w.vm.deleteRow({ id: 't-2' })
		expect(seen).toEqual([{ register: 'pipelinq', schema: 'task', id: 't-2' }])
	})
})
