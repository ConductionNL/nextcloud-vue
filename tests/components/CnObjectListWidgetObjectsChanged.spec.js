/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnObjectListWidget follows `cn:objects-changed` for its own register and
 * schema: a task ticked in one list leaves every other list of tasks on the
 * board, without a page reload (widget-subscriptions, launchpad Vandaag
 * board). Its own writes it already shows, so it reads nothing for those.
 *
 * @spec openspec/changes/widget-subscriptions/specs/object-list-widget/spec.md
 */

import { flushPromises, shallowMount } from '@vue/test-utils'
import { dispatchObjectsChanged } from '../../src/utils/objectSignals.js'

const mockGet = jest.fn()
const mockPatch = jest.fn()

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a), patch: (...a) => mockPatch(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (u, p = {}) => u.replace('{register}', p.register).replace('{schema}', p.schema).replace('{id}', p.id) }))

const CnObjectListWidget = require('../../src/components/CnObjectListWidget/CnObjectListWidget.vue').default

const mounted = []

function mountWidget(content = {}) {
	const wrapper = shallowMount(CnObjectListWidget, {
		propsData: { content: { register: 'tasks', schema: 'task', limit: 5, ...content } },
		stubs: { CnDataTable: true, CnFormDialog: true, CnPagination: true, CnWidgetEmptyState: true },
		mocks: { t: (_a, s) => s },
	})
	mounted.push(wrapper)
	return wrapper
}

describe('CnObjectListWidget — cn:objects-changed', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		mockGet.mockResolvedValue({ data: { results: [{ id: '1', title: 'Gherson en Johan bij dossiq betrekken' }], total: 1 } })
		mockPatch.mockResolvedValue({ data: {} })
	})

	afterEach(() => {
		mounted.splice(0).forEach((wrapper) => wrapper.unmount())
	})

	it('reads its rows again when another widget changed its register and schema', async () => {
		const w = mountWidget()
		await flushPromises()
		mockGet.mockClear()
		mockGet.mockResolvedValue({ data: { results: [], total: 0 } })

		dispatchObjectsChanged({ register: 'tasks', schema: 'task', id: '1' })
		await flushPromises()

		expect(mockGet).toHaveBeenCalledTimes(1)
		expect(w.vm.rows).toEqual([])
	})

	it('reads nothing for a change of another schema', async () => {
		mountWidget()
		await flushPromises()
		mockGet.mockClear()

		dispatchObjectsChanged({ register: 'tasks', schema: 'ticket', id: '9' })
		await flushPromises()

		expect(mockGet).not.toHaveBeenCalled()
	})

	it('reads nothing for its own write, while a second list of the same schema does', async () => {
		const own = mountWidget()
		const other = mountWidget()
		await flushPromises()
		mockGet.mockClear()

		await own.vm.patchRow({ id: '1' }, { done: true })
		await flushPromises()

		// One read: the other list's. The writing list keeps what it shows.
		expect(mockPatch).toHaveBeenCalledTimes(1)
		expect(mockGet).toHaveBeenCalledTimes(1)
		expect(other.vm.rows.length).toBe(1)
	})

	it('stops listening once unmounted', async () => {
		const w = mountWidget()
		await flushPromises()
		w.unmount()
		mounted.splice(mounted.indexOf(w), 1)
		mockGet.mockClear()

		dispatchObjectsChanged({ register: 'tasks', schema: 'task', id: '1' })
		await flushPromises()

		expect(mockGet).not.toHaveBeenCalled()
	})
})
