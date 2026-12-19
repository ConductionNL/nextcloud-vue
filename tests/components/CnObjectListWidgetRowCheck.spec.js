/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `content.rowCheck` completes a row from the list (widget-chrome,
 * REQ-WCH-005): the field is saved as `doneValue` through OpenRegister, the
 * done row stays 600 ms, leaves, and an undo toast of 6 s puts it back. A
 * refused save keeps the row as it was and says so.
 *
 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md
 */
import { shallowMount } from '@vue/test-utils'

const mockPatch = jest.fn()
const mockShowUndo = jest.fn()
const mockShowError = jest.fn()

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: () => Promise.resolve({ data: { results: [], total: 0 } }), patch: (...a) => mockPatch(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (u, p = {}) => `/index.php${u.replace(/\{(\w+)\}/g, (m, k) => p[k])}` }))
jest.mock('@nextcloud/dialogs', () => ({ showUndo: (...a) => mockShowUndo(...a), showError: (...a) => mockShowError(...a) }))

const CnObjectListWidget = require('../../src/components/CnObjectListWidget/CnObjectListWidget.vue').default

const ROWS = [
	{ id: 't-1', title: 'Offerte sturen', status: 'open' },
	{ id: 't-2', title: 'Bel terug', status: 'open' },
]

async function mountWidget(rowCheck = { field: 'status', doneValue: 'completed', undoneValue: 'open' }) {
	const wrapper = shallowMount(CnObjectListWidget, {
		propsData: { content: { register: 'tasks', schema: 'nc-task', columns: [{ key: 'title', label: 'Title' }], rowCheck } },
		stubs: { CnDataTable: true, CnFormDialog: true, CnPagination: true, CnWidgetEmptyState: true },
		mocks: { t: (_a, s) => s },
	})
	await new Promise((resolve) => setTimeout(resolve, 0))
	await new Promise((resolve) => setTimeout(resolve, 0))
	wrapper.vm.rows = ROWS.map((r) => ({ ...r }))
	return wrapper
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('CnObjectListWidget rowCheck', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		jest.useRealTimers()
	})

	it('hands the table its row check, or none without a field', async () => {
		expect((await mountWidget()).vm.rowCheckConfig).toEqual({ field: 'status', doneValue: 'completed' })
		expect((await mountWidget({ doneValue: 'x' })).vm.rowCheckConfig).toBeNull()
	})

	it('saves the done value, keeps the row 600 ms, lets it leave in 160 ms, then removes it with an undo toast', async () => {
		mockPatch.mockResolvedValue({ data: {} })
		const wrapper = await mountWidget()
		const leaving = []
		wrapper.vm.$watch('leavingRowIds', (ids) => {
			leaving.push([...ids])
			if (ids.length > 0) {
				leaving.push(wrapper.vm.tableRowClass(ROWS[0]), wrapper.vm.tableRowClass(ROWS[1]))
			}
		})
		const pending = wrapper.vm.onRowCheck({ row: ROWS[0], checked: true })
		await Promise.resolve()
		await Promise.resolve()
		await Promise.resolve()
		expect(wrapper.vm.rows[0].status).toBe('completed')
		await pending
		expect(leaving).toEqual([['t-1'], 'cn-object-list-widget__row--leaving', '', []])
		expect(mockPatch).toHaveBeenCalledWith('/index.php/apps/openregister/api/objects/tasks/nc-task/t-1', { status: 'completed' }, expect.any(Object))
		expect(wrapper.vm.rows.map((r) => r.id)).toEqual(['t-2'])
		expect(mockShowUndo).toHaveBeenCalledWith('Task completed', expect.any(Function), { timeout: 6000 })
	})

	it('removes the row without the leave under reduced motion', async () => {
		mockPatch.mockResolvedValue({ data: {} })
		const matchMedia = window.matchMedia
		window.matchMedia = jest.fn().mockReturnValue({ matches: true })
		const wrapper = await mountWidget()
		const leaving = []
		wrapper.vm.$watch('leavingRowIds', (ids) => leaving.push([...ids]))
		await wrapper.vm.onRowCheck({ row: ROWS[0], checked: true })
		window.matchMedia = matchMedia
		expect(leaving).toEqual([])
		expect(window.matchMedia).toBe(matchMedia)
		expect(wrapper.vm.rows.map((r) => r.id)).toEqual(['t-2'])
		expect(wrapper.vm.leavingRowIds).toEqual([])
	})

	it('undo saves the value before and puts the row back at its place', async () => {
		mockPatch.mockResolvedValue({ data: {} })
		const wrapper = await mountWidget()
		await wrapper.vm.undoRowCheck({ row: { ...ROWS[0], status: 'completed' }, field: 'status', previous: 'open', index: 0 })
		expect(mockPatch).toHaveBeenLastCalledWith('/index.php/apps/openregister/api/objects/tasks/nc-task/t-1', { status: 'open' }, expect.any(Object))
		expect(wrapper.vm.rows.map((r) => [r.id, r.status])).toEqual([['t-1', 'open'], ['t-2', 'open']])
	})

	it('a refused save keeps the row as it was and says so', async () => {
		mockPatch.mockRejectedValue(new Error('403'))
		const wrapper = await mountWidget()
		await wrapper.vm.onRowCheck({ row: ROWS[0], checked: true })
		await flush()
		expect(wrapper.vm.rows.map((r) => [r.id, r.status])).toEqual([['t-1', 'open'], ['t-2', 'open']])
		expect(mockShowError).toHaveBeenCalled()
		expect(mockShowUndo).not.toHaveBeenCalled()
	})

	it('reopening saves the undone value and the row stays', async () => {
		mockPatch.mockResolvedValue({ data: {} })
		const wrapper = await mountWidget()
		wrapper.vm.rows = [{ id: 't-1', title: 'Offerte sturen', status: 'completed' }]
		await wrapper.vm.onRowCheck({ row: wrapper.vm.rows[0], checked: false })
		expect(mockPatch).toHaveBeenCalledWith(expect.any(String), { status: 'open' }, expect.any(Object))
		expect(wrapper.vm.rows).toEqual([{ id: 't-1', title: 'Offerte sturen', status: 'open' }])
		expect(mockShowUndo).not.toHaveBeenCalled()
	})

	it('saves on rowCheck.endpoint when the list declares one, the undo too', async () => {
		mockPatch.mockResolvedValue({ data: {} })
		const wrapper = await mountWidget({ field: 'status', doneValue: 'completed', endpoint: '/apps/openregister/api/tasks/{id}' })
		await wrapper.vm.onRowCheck({ row: ROWS[0], checked: true })
		expect(mockPatch).toHaveBeenCalledWith('/index.php/apps/openregister/api/tasks/t-1', { status: 'completed' })
		const undo = mockShowUndo.mock.calls[0][1]
		await undo()
		expect(mockPatch).toHaveBeenLastCalledWith('/index.php/apps/openregister/api/tasks/t-1', { status: 'open' })
		expect(wrapper.vm.rows.map((r) => r.id)).toEqual(['t-1', 't-2'])
	})

	it('ignores an endpoint that is not an app URL with {id}', async () => {
		mockPatch.mockResolvedValue({ data: {} })
		for (const endpoint of ['https://evil.example/{id}', '/apps/openregister/api/tasks', 42]) {
			mockPatch.mockClear()
			const wrapper = await mountWidget({ field: 'status', doneValue: 'completed', undo: false, endpoint })
			await wrapper.vm.onRowCheck({ row: ROWS[0], checked: true })
			expect(mockPatch).toHaveBeenCalledWith('/index.php/apps/openregister/api/objects/tasks/nc-task/t-1', { status: 'completed' }, expect.any(Object))
		}
	})
})
