/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnTasksTab when the user has no calendar that takes tasks (openregister#977):
 * the empty state says so and offers to create a task list.
 */
jest.mock('@nextcloud/router', () => ({ generateUrl: (p) => p }))

import { flushPromises, mount } from '@vue/test-utils'
import CnTasksTab from '../../src/components/CnObjectSidebar/CnTasksTab.vue'

const stubs = {
	NcButton: { emits: ['click'], template: '<button v-bind="$attrs" @click="$emit(\'click\', $event)"><slot name="icon" /><slot /></button>' },
	NcTextField: { props: ['modelValue'], template: '<input class="tf" :value="modelValue" />' },
	NcDateTimePickerNative: true,
	NcSelect: { template: '<div class="sel" />' },
	NcLoadingIcon: true,
}

function mountTab() {
	return mount(CnTasksTab, { props: { objectId: 'o-1', register: 'dossiq', schema: 'case' }, global: { stubs } })
}

function respond(body, ok = true) {
	return { ok, json: async () => body }
}

describe('CnTasksTab without a task list', () => {
	it('offers to create a task list when the listing says the calendar is missing', async () => {
		global.fetch = jest.fn(async () => respond({ results: [], total: 0, calendarMissing: true }))
		const w = mountTab()
		await flushPromises()

		expect(w.find('[data-testid="cn-tasks-tab-no-list"]').exists()).toBe(true)
		expect(w.find('[data-testid="cn-tasks-tab-create-list"]').text()).toContain('Create task list')
	})

	it('creates the list, then loads the tasks again', async () => {
		let hasList = false
		global.fetch = jest.fn(async (url, init = {}) => {
			if (url.includes('/integrations/tasks/lists') && init.method === 'POST') {
				hasList = true
				return respond({ id: 9, uri: 'tasks', created: true })
			}
			if (url.includes('/tasks?')) {
				return respond(hasList ? { results: [], total: 0 } : { results: [], total: 0, calendarMissing: true })
			}
			return respond({ ocs: { data: { users: {} } } })
		})
		const w = mountTab()
		await flushPromises()

		await w.find('[data-testid="cn-tasks-tab-create-list"]').trigger('click')
		await flushPromises()

		const posts = global.fetch.mock.calls.filter(([url, init]) => url.includes('/integrations/tasks/lists') && init?.method === 'POST')
		expect(posts).toHaveLength(1)
		expect(global.fetch.mock.calls.filter(([url]) => url.includes('/tasks?'))).toHaveLength(2)
		expect(w.find('[data-testid="cn-tasks-tab-no-list"]').exists()).toBe(false)
		expect(w.text()).toContain('No linked tasks')
	})

	it('keeps the offer and says so when creating fails', async () => {
		global.fetch = jest.fn(async (url, init = {}) => {
			if (url.includes('/integrations/tasks/lists') && init.method === 'POST') {
				return respond({ error: 'boom' }, false)
			}
			return respond({ results: [], total: 0, calendarMissing: true })
		})
		const w = mountTab()
		await flushPromises()

		await w.find('[data-testid="cn-tasks-tab-create-list"]').trigger('click')
		await flushPromises()

		expect(w.find('[data-testid="cn-tasks-tab-no-list"]').exists()).toBe(true)
		expect(w.find('[role="alert"]').text()).toContain('could not be created')
	})

	it('shows the plain empty line when a list exists but holds no tasks', async () => {
		global.fetch = jest.fn(async () => respond({ results: [], total: 0 }))
		const w = mountTab()
		await flushPromises()

		expect(w.find('[data-testid="cn-tasks-tab-no-list"]').exists()).toBe(false)
		expect(w.text()).toContain('No linked tasks')
	})
})
