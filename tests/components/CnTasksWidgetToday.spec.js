/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnTasksWidget today only and the empty title (eyebrow-source-tasks-today):
 * Mijn zaken's side card lists today's tasks, or "No tasks for today" above
 * its empty line.
 *
 * @spec openspec/specs/cn-tasks-entity-source/spec.md#requirement-the-tasks-card-can-show-only-todays-tasks
 * @spec openspec/specs/cn-tasks-entity-source/spec.md#requirement-the-empty-tasks-card-can-carry-a-title
 */
var mockRefetch = jest.fn(() => Promise.resolve())
var mockSource = null
var mockState = { data: null, loading: false, error: '' }
var mockPost = jest.fn(() => Promise.resolve({ data: {} }))
var mockUid = { uid: 'alice' }

jest.mock('../../src/composables/useEndpointSource.js', () => {
	const { computed } = require('vue')
	return {
		useEndpointSource: (source) => {
			mockSource = source
			return {
				data: computed(() => mockState.data),
				loading: computed(() => mockState.loading),
				error: computed(() => mockState.error),
				refetch: mockRefetch,
			}
		},
	}
})

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: {
		get: jest.fn(() => Promise.resolve({ data: {} })),
		post: (...args) => mockPost(...args),
	},
}))

jest.mock('@nextcloud/auth', () => ({
	__esModule: true,
	getCurrentUser: () => mockUid,
}))

import { showError } from '@nextcloud/dialogs'
import { mount } from '@vue/test-utils'

const CnTasksWidget = require('../../src/components/CnTasksWidget/CnTasksWidget.vue').default

/**
 * A task row as the inbox read returns it.
 *
 * @param {object} overrides Fields to override on the default row.
 * @return {object} The row.
 */
function task(overrides = {}) {
	return {
		uuid: 'task-1',
		displayTitle: 'Beoordeel offerte serverhal',
		state: 'active',
		isTerminal: false,
		priority: 'high',
		assignee: 'alice',
		subject: { uuid: 'o-1', register: 'dossiq', schema: 'case', title: 'Dossier 12' },
		dueAt: '2026-09-04T17:00:00+02:00',
		overdue: false,
		daysUntilDue: 3,
		daysOverdue: null,
		...overrides,
	}
}

function mountWidget({ payload = null, loading = false, error = '', content = {}, router = null } = {}) {
	mockState.data = payload
	mockState.loading = loading
	mockState.error = error
	mockRefetch.mockClear()
	mockPost.mockClear()
	showError.mockClear()
	return mount(CnTasksWidget, {
		propsData: { content, translate: (k) => k },
		mocks: router ? { $router: router } : {},
		stubs: { NcLoadingIcon: true },
	})
}

/**
 * An ISO time a number of days from now, at noon local time.
 *
 * @param {number} days Days from today.
 * @return {string} The time.
 */
function inDays(days) {
	const at = new Date()
	at.setHours(12, 0, 0, 0)
	at.setDate(at.getDate() + days)
	return at.toISOString()
}

describe('CnTasksWidget today only', () => {
	it('lists only the task due today and counts it', () => {
		const results = [
			task({ uuid: 'today', displayTitle: 'Bel aanvrager', dueAt: inDays(0) }),
			task({ uuid: 'later-1', displayTitle: 'Later een', dueAt: inDays(7) }),
			task({ uuid: 'later-2', displayTitle: 'Later twee', dueAt: inDays(8) }),
		]
		// The server filters on dueBefore, so its total counts what is due.
		const w = mountWidget({ payload: { results, total: 1 }, content: { dueWithin: 'today' } })
		const rows = w.findAll('.cn-tasks-widget__row')
		expect(rows.length).toBe(1)
		expect(w.text()).toContain('Bel aanvrager')
		expect(w.find('.cn-tasks-widget__count').text()).toContain('1')
		expect(w.find('.cn-tasks-widget__more').exists()).toBe(false)
	})

	it('keeps overdue tasks and drops tasks without a deadline', () => {
		const results = [
			task({ uuid: 'overdue', dueAt: inDays(-2), overdue: true }),
			task({ uuid: 'none', dueAt: null }),
		]
		const w = mountWidget({ payload: { results, total: 1 }, content: { dueWithin: 'today' } })
		expect(w.findAll('.cn-tasks-widget__row').length).toBe(1)
	})

	it('lists 6, counts 9 and says +3 more when more tasks are due than fit', () => {
		const results = Array.from({ length: 6 }, (_, i) => task({ uuid: 'd' + i, displayTitle: 'Taak ' + i, dueAt: inDays(0) }))
		const w = mountWidget({ payload: { results, total: 9 }, content: { dueWithin: 'today', limit: 6 } })
		expect(w.findAll('.cn-tasks-widget__row').length).toBe(6)
		expect(w.find('.cn-tasks-widget__count').text()).toContain('9')
		expect(w.find('.cn-tasks-widget__more').text()).toContain('+3 more')
	})

	it('lists five due tasks whole and counts five', () => {
		const results = Array.from({ length: 5 }, (_, i) => task({ uuid: 'd' + i, dueAt: inDays(0) }))
		const w = mountWidget({ payload: { results, total: 5 }, content: { dueWithin: 'today', limit: 6 } })
		expect(w.findAll('.cn-tasks-widget__row').length).toBe(5)
		expect(w.find('.cn-tasks-widget__count').text()).toContain('5')
		expect(w.find('.cn-tasks-widget__more').exists()).toBe(false)
	})

	it('asks the server for the tasks due before the start of tomorrow', () => {
		mountWidget({ payload: { results: [], total: 0 }, content: { dueWithin: 'today' } })
		const tomorrow = new Date()
		tomorrow.setHours(0, 0, 0, 0)
		tomorrow.setDate(tomorrow.getDate() + 1)
		expect(mockSource().params.dueBefore).toBe(tomorrow.toISOString())
		mountWidget({ payload: { results: [], total: 0 } })
		expect(mockSource().params.dueBefore).toBeUndefined()
	})

	it('counts a date-only deadline of today as due today', () => {
		const now = new Date()
		const pad = (n) => String(n).padStart(2, '0')
		const today = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate())
		const w = mountWidget({ payload: { results: [task({ uuid: 'bare', displayTitle: 'Datumtaak', dueAt: today })], total: 1 }, content: { dueWithin: 'today' } })
		expect(w.findAll('.cn-tasks-widget__row').length).toBe(1)
		expect(w.text()).toContain('Datumtaak')
	})

	it('lists every open task without dueWithin', () => {
		const results = [task({ uuid: 'a', dueAt: inDays(0) }), task({ uuid: 'b', dueAt: inDays(7) })]
		const w = mountWidget({ payload: { results, total: 2 } })
		expect(w.findAll('.cn-tasks-widget__row').length).toBe(2)
	})
})

describe('CnTasksWidget empty title', () => {
	it('draws the title above the empty line when nothing is due today', () => {
		const w = mountWidget({
			payload: { results: [task({ dueAt: inDays(7) })], total: 1 },
			content: { dueWithin: 'today', emptyTitle: 'No tasks for today', emptyText: 'Everything is done.' },
		})
		const title = w.find('[data-testid="cn-tasks-widget-empty-title"]')
		expect(title.text()).toBe('No tasks for today')
		const empty = w.find('.cn-tasks-widget__empty')
		expect(empty.text()).toBe('Everything is done.')
		const html = w.html()
		expect(html.indexOf('cn-tasks-widget__empty-title')).toBeLessThan(html.indexOf('class="cn-tasks-widget__empty"'))
	})

	it('stays one line without emptyTitle', () => {
		const w = mountWidget({ payload: { results: [], total: 0 } })
		expect(w.find('[data-testid="cn-tasks-widget-empty-title"]').exists()).toBe(false)
		expect(w.find('.cn-tasks-widget__empty').text()).toBe('No open tasks')
	})
})
