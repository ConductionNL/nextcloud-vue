/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 *
 * A named source that declares `queryParams` is narrowed by those keys of the
 * address it opens on. The flow progress report links a step's overdue count
 * to the task inbox as `?scope=all&flow=&node=&overdue=true`; the inbox lists
 * those tasks, not the default "Assigned to me" list.
 *
 * @spec openspec/changes/tasks-progress-report/tasks.md#task-4-2
 */

var mockGet = jest.fn(() => Promise.resolve({ data: { results: [], total: 0 } }))

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: (...args) => mockGet(...args) },
}))

import { flushPromises, mount } from '@vue/test-utils'
import { nextTick, reactive, ref } from 'vue'
const { useNamedSource, routeQueryParams } = require('../../src/components/CnIndexPage/useNamedSource.js')
const { indexSources } = require('../../src/composables/indexSources.js')

/** @return {object} The params of the most recent GET. */
function lastParams() {
	return mockGet.mock.calls[mockGet.mock.calls.length - 1][1].params
}

function mountHost(route) {
	return mount({
		template: '<div />',
		setup() {
			return { named: useNamedSource({ entitySource: 'tasks', sourceConfig: {} }, { activeQuickFilterIndex: ref(null) }) }
		},
	}, route ? { mocks: { $route: route } } : {})
}

beforeEach(() => mockGet.mockClear())

describe('a named source reads its declared address query', () => {
	it('reads only the declared keys', () => {
		const source = { queryParams: ['flow', 'overdue'] }
		expect(routeQueryParams(source, { flow: 'f1', overdue: 'true', admin: '1', node: '' })).toEqual({ flow: 'f1', overdue: 'true' })
		expect(routeQueryParams({}, { flow: 'f1' })).toEqual({})
		expect(routeQueryParams(source, { flow: ['f2', 'f3'] })).toEqual({ flow: 'f2' })
	})

	it('the task inbox lands on the report link\'s tasks, over the default tab', async () => {
		expect(indexSources.tasks().queryParams).toEqual(expect.arrayContaining(['scope', 'flow', 'node', 'overdue', 'isTerminal']))
		mountHost({ query: { scope: 'all', flow: 'flow-1', node: 'node-a', overdue: 'true', isTerminal: 'false', other: 'x' } })
		await flushPromises()
		const params = lastParams()
		expect(params.scope).toBe('all')
		expect(params.flow).toBe('flow-1')
		expect(params.node).toBe('node-a')
		expect(params.overdue).toBe('true')
		expect(params.isTerminal).toBe('false')
		expect(params.other).toBeUndefined()
	})

	it('reloads when the address query changes', async () => {
		const route = reactive({ query: { flow: 'flow-1' } })
		mountHost(route)
		await flushPromises()
		expect(lastParams().flow).toBe('flow-1')
		route.query = { flow: 'flow-2', node: 'node-b' }
		await nextTick()
		await flushPromises()
		expect(lastParams().flow).toBe('flow-2')
		expect(lastParams().node).toBe('node-b')
	})

	it('without a query the inbox keeps its default', async () => {
		mountHost({ query: {} })
		await flushPromises()
		expect(lastParams().scope).toBe('assigned')
		expect(lastParams().flow).toBeUndefined()
	})
})
