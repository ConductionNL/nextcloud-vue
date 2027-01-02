/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnTasksCard with source="flow-tasks", and the registry's tasks
 * integration reading flow tasks by object.
 *
 * @spec openspec/changes/flow-task-inbox-projections (openregister) task 5.2
 */
const mockStore = {
	fetchFor: jest.fn(),
	runVerb: jest.fn(),
}
jest.mock('../../src/composables/useTaskInboxStore.js', () => ({ __esModule: true, useTaskInboxStore: () => mockStore }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (p) => p }))

import { flushPromises, mount } from '@vue/test-utils'
import CnTasksCard from '../../src/components/CnTasksCard/CnTasksCard.vue'
import { tasksIntegration } from '../../src/integrations/builtin/tasks.js'
import { loadLazyComponent } from '../../src/utils/lazyComponent.js'

const past = '2020-01-01T00:00:00Z'
const future = '2099-01-01T00:00:00Z'
const ROWS = [
	{ uuid: 'mine', title: 'Mine', dueAt: future, overdue: false, state: 'active', assignee: 'jan', can: ['complete'] },
	{ uuid: 'pool', title: 'Pooled', dueAt: past, overdue: true, state: 'enabled', assignee: null, candidateGroups: ['backoffice'], can: ['claim'] },
	{ uuid: 'watch', title: 'Watched', dueAt: null, state: 'available', assignee: null, candidateGroups: ['backoffice'], can: [] },
]

const stubs = {
	CnDetailCard: { template: '<section><slot /><slot name="footer" /></section>' },
	CnUserActionMenu: { template: '<span><slot /></span>' },
	NcLoadingIcon: true,
}

/**
 * @param {object} props Props.
 * @return {import('@vue/test-utils').VueWrapper} The card.
 */
function mountCard(props = {}) {
	return mount(CnTasksCard, {
		props: { registerId: '', schemaId: '', objectId: 'obj-1', source: 'flow-tasks', ...props },
		global: { stubs },
	})
}

beforeEach(() => {
	mockStore.fetchFor.mockReset()
	mockStore.runVerb.mockReset()
	global.fetch = jest.fn()
})

describe('CnTasksCard on flow tasks', () => {
	it('reads the flow tasks of the object, not the VTODO sub-resource', async () => {
		mockStore.fetchFor.mockResolvedValue({ results: ROWS, total: 3 })
		mountCard()
		await flushPromises()

		expect(mockStore.fetchFor).toHaveBeenCalledWith({ objectUuid: 'obj-1', scope: 'all' })
		expect(global.fetch).not.toHaveBeenCalled()
	})

	it('takes overdue from the server and shows the CMMN state', async () => {
		mockStore.fetchFor.mockResolvedValue({ results: ROWS, total: 3 })
		const wrapper = mountCard()
		await flushPromises()

		const byId = Object.fromEntries(wrapper.vm.allTasks.map((task) => [task.id, task]))
		expect(wrapper.vm.isOverdue(byId.pool)).toBe(true)
		// A past due date the server does not call overdue is not overdue.
		expect(wrapper.vm.isOverdue({ ...byId.mine, dueDate: past })).toBe(false)
		expect(byId.mine.status).toBe('active')
		expect(byId.pool.status).toBe('enabled')
	})

	it('shows a pooled task without an assignee and offers Claim only where can holds it', async () => {
		mockStore.fetchFor.mockResolvedValue({ results: ROWS, total: 3 })
		const wrapper = mountCard()
		await flushPromises()

		expect(wrapper.find('[data-testid="cn-tasks-card-claim-pool"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-tasks-card-claim-watch"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-tasks-card-claim-mine"]').exists()).toBe(false)
		expect(wrapper.text()).toContain('Unassigned')
	})

	it('claims through the inbox verb and reads the list again', async () => {
		mockStore.fetchFor.mockResolvedValue({ results: ROWS, total: 3 })
		mockStore.runVerb.mockResolvedValue({ ok: true })
		const wrapper = mountCard()
		await flushPromises()

		await wrapper.find('[data-testid="cn-tasks-card-claim-pool"]').trigger('click')
		await flushPromises()

		expect(mockStore.runVerb).toHaveBeenCalledWith('pool', 'claim')
		expect(mockStore.fetchFor).toHaveBeenCalledTimes(2)
	})

	it('counts Show all from the server total, not the page of rows', async () => {
		mockStore.fetchFor.mockResolvedValue({ results: ROWS, total: 12 })
		const wrapper = mountCard({ maxDisplay: 2 })
		await flushPromises()

		expect(wrapper.vm.totalTasks).toBe(12)
		expect(wrapper.find('.cn-tasks-card__show-all').text()).toContain('(12)')
	})
})

describe('the registry tasks integration', () => {
	it('mounts the tab and the widget on the flow-tasks source', async () => {
		// The registry holds lazy wrappers; the adapters are what they load.
		const tabAdapter = await loadLazyComponent(tasksIntegration.tab)
		const widgetAdapter = await loadLazyComponent(tasksIntegration.widget)
		const tab = tabAdapter.render.call({ register: 'r', schema: 's', objectId: 'o', apiBase: '/a', $emit: jest.fn() })
		const widget = widgetAdapter.render.call({ register: 'r', schema: 's', objectId: 'o', apiBase: '/a' })

		expect(tab.props.source).toBe('flow-tasks')
		expect(tab.props.objectId).toBe('o')
		expect(widget.props.source).toBe('flow-tasks')
		expect(widget.props.registerId).toBe('r')
	})
})
