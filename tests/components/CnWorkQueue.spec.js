/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnWorkQueue: one queue of everything waiting on the reader, in the groups
 * the server declares (dossiq's PersonalQueueView; pipelinq's queue).
 *
 * @spec openspec/specs/work-queue/spec.md#requirement-one-queue-over-every-source
 */
import axios from '@nextcloud/axios'
import { subscribe, unsubscribe } from '@nextcloud/event-bus'
import { flushPromises, mount } from '@vue/test-utils'
import CnWorkQueue from '../../src/components/CnWorkQueue/CnWorkQueue.vue'
import { getWidgetTypeEntry } from '../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js'
import { invalidateEndpointSourceCache } from '../../src/composables/useEndpointSource.js'
import { loadLazyComponent } from '../../src/utils/lazyComponent.js'
import { openRowTarget } from '../../src/utils/linkNavigation.js'

import '../../src/components/CnWidgetGrid/registerDashboardWidgets.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (p) => `/nc${p}`, generateOcsUrl: (p) => p, generateFilePath: (p) => p, imagePath: (p) => p }))
jest.mock('@nextcloud/event-bus', () => ({ emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))
jest.mock('../../src/utils/linkNavigation.js', () => ({ ...jest.requireActual('../../src/utils/linkNavigation.js'), openRowTarget: jest.fn() }))

const QUEUE = {
	groups: [
		{
			key: 'tasks',
			label: 'Tasks',
			closesWhen: 'Closes when you complete the task.',
			items: [
				{ id: 't1', title: 'Advies opvragen', dueAt: '2026-10-21', deadlineTier: 'overdue', href: '/nc/apps/dossiq/tasks/t1' },
				{ id: 't2', title: 'Locatiebezoek plannen', covered: true, coveredFor: 'Sanne de Vries', waiting: { on: 'applicant', days: 4, chases: 2 } },
			],
		},
		{ key: 'mentions', label: 'Mentions', items: [{ id: 'm1', title: 'Vraag over Lindelaan', route: { name: 'CaseDetail', params: { id: 'z-82' } } }] },
	],
	hiddenGroups: [],
	unavailable: [{ source: 'calendar', label: 'Calendar' }],
}

const CONTENT = {
	source: { url: '/apps/dossiq/api/personal-queue' },
	hide: '/apps/dossiq/api/personal-queue/groups/{group}/hide',
	show: '/apps/dossiq/api/personal-queue/groups/{group}/show',
}

const STUBS = {
	NcEmptyContent: { props: ['name', 'description'], template: '<div class="empty">{{ name }} {{ description }}<slot name="action" /></div>' },
	NcNoteCard: { props: ['type'], template: '<div class="note"><slot /></div>' },
	NcLoadingIcon: true,
}

/**
 * Mount the queue and let it read.
 *
 * @param {object} content The config.
 * @param {object} router A router double.
 * @return {Promise<import('@vue/test-utils').VueWrapper>} The queue.
 */
async function mountQueue(content = CONTENT, router = null) {
	const w = mount(CnWorkQueue, {
		props: { content, title: 'Your queue' },
		global: { stubs: STUBS, mocks: router ? { $router: router } : {} },
	})
	await flushPromises()
	return w
}

describe('CnWorkQueue', () => {
	beforeEach(() => {
		axios.get.mockReset()
		axios.post.mockReset()
		openRowTarget.mockReset()
		invalidateEndpointSourceCache()
		axios.get.mockResolvedValue({ data: QUEUE })
	})

	it('draws the server\'s groups, names an unreadable source, and is a catalog widget', async () => {
		expect(await loadLazyComponent(getWidgetTypeEntry('work-queue').renderer)).toBe(CnWorkQueue)
		const w = await mountQueue()
		expect(axios.get.mock.calls[0][0]).toBe('/nc/apps/dossiq/api/personal-queue')
		expect(w.find('[data-testid="cn-work-queue-group-tasks"]').text()).toContain('Closes when you complete the task.')
		expect(w.find('[data-testid="cn-work-queue-unavailable-calendar"]').text()).toBe('Calendar could not be read, so this list is incomplete.')
		expect(w.find('[data-testid="cn-work-queue-item-t1"]').classes()).toContain('cn-work-queue__item--late')
		expect(w.find('[data-testid="cn-work-queue-item-t2"]').text()).toContain('Covering for Sanne de Vries')
		expect(w.find('[data-testid="cn-work-queue-waiting-t2"]').text()).toBe('Waiting on the applicant for 4 days, chased 2 times')
	})

	// @spec openspec/specs/work-queue/spec.md#requirement-a-covered-item-says-for-whom-and-until-when
	it('says a covered item is for whom and until when, by display name, and falls back without the last day', async () => {
		axios.get.mockResolvedValue({ data: { groups: [{ key: 'cases', label: 'Cases', items: [
			{ id: 'c1', title: 'Dakkapel', covered: true, coveredFor: 'jan', coveredForName: 'Jan de Boer', coveredUntil: '2099-11-02' },
			{ id: 'c2', title: 'Schutting', covered: true, coveredFor: 'jan', coveredUntil: 'not a date' },
			{ id: 'c3', title: 'Aanbouw', covered: true, coveredFor: 'jan', coveredForName: 'Jan de Boer' },
			{ id: 'c4', title: 'Eigen zaak', covered: false, coveredForName: 'Jan de Boer', coveredUntil: '2099-11-02' },
		] }] } })
		const w = await mountQueue()
		expect(w.find('[data-testid="cn-work-queue-covered-c1"]').text()).toBe('For Jan de Boer, until Nov 2, 2099')
		expect(w.find('[data-testid="cn-work-queue-covered-c2"]').text()).toBe('Covering for jan')
		expect(w.find('[data-testid="cn-work-queue-covered-c3"]').text()).toBe('Covering for Jan de Boer')
		expect(w.find('[data-testid="cn-work-queue-covered-c4"]').exists()).toBe(false)
	})

	it('hides a group until tomorrow through the server and shows it again', async () => {
		const w = await mountQueue()
		axios.post.mockResolvedValueOnce({ data: { hiddenGroups: ['tasks'] } })
		await w.find('[data-testid="cn-work-queue-hide-tasks"]').trigger('click')
		await flushPromises()
		expect(axios.post).toHaveBeenCalledWith('/nc/apps/dossiq/api/personal-queue/groups/tasks/hide', {})
		expect(w.find('[data-testid="cn-work-queue-group-tasks"]').exists()).toBe(false)
		axios.post.mockResolvedValueOnce({ data: { hiddenGroups: [] } })
		await w.find('[data-testid="cn-work-queue-show-tasks"]').trigger('click')
		await flushPromises()
		expect(w.find('[data-testid="cn-work-queue-group-tasks"]').exists()).toBe(true)
	})

	it('opens a route through the router and an href like a link', async () => {
		const router = { push: jest.fn(() => Promise.resolve()), resolve: () => ({ href: '/nc/apps/dossiq/cases/z-82' }) }
		const w = await mountQueue(CONTENT, router)
		await w.find('[data-testid="cn-work-queue-item-m1"] a').trigger('click')
		expect(router.push).toHaveBeenCalledWith({ name: 'CaseDetail', params: { id: 'z-82' } })
		await w.find('[data-testid="cn-work-queue-item-t1"] a').trigger('click')
		expect(openRowTarget.mock.calls[0][1]).toBe('/nc/apps/dossiq/tasks/t1')
		expect(w.find('[data-testid="cn-work-queue-item-t1"] a').attributes('href')).toBe('/nc/apps/dossiq/tasks/t1')
	})

	it('says nothing is waiting when it is empty, and fails with a retry', async () => {
		axios.get.mockResolvedValue({ data: { groups: [] } })
		const empty = await mountQueue()
		expect(empty.find('[data-testid="cn-work-queue-empty"]').exists()).toBe(true)
		expect(empty.find('[data-testid="cn-work-queue-hide-tasks"]').exists()).toBe(false)

		invalidateEndpointSourceCache()
		axios.get.mockRejectedValueOnce(new Error('down'))
		const broken = await mountQueue()
		expect(broken.find('[data-testid="cn-work-queue-error"]').exists()).toBe(true)
		expect(broken.find('[data-testid="cn-work-queue-empty"]').exists()).toBe(false)
	})

	it('reads again on a page refresh, and stops listening when it goes', async () => {
		const w = await mountQueue()
		const [channel, handler] = subscribe.mock.calls.at(-1)
		expect(channel).toBe('cn:page:refresh')
		await handler()
		await flushPromises()
		expect(axios.get).toHaveBeenCalledTimes(2)
		w.unmount()
		expect(unsubscribe).toHaveBeenCalledWith('cn:page:refresh', handler)
	})

	describe('a flat list (pl4-work-queue)', () => {
		const FLAT = {
			items: [
				{ id: 'l1', entityType: 'lead', title: 'Acme renewal', stageOrStatus: 'Proposal', dueDate: '2026-10-01', isOverdue: true, routeName: 'LeadDetail' },
				{ id: 'r1', entityType: 'request', title: 'Broken link', stageOrStatus: 'new', dueDate: null, isOverdue: false, routeName: 'TicketDetail' },
			],
			total: 7,
		}
		const FLAT_CONTENT = {
			source: { url: '/apps/pipelinq/api/worklist/mine', params: { limit: 5 } },
			itemsPath: 'items',
			totalPath: 'total',
			dueField: 'dueDate',
			lateField: 'isOverdue',
			subField: 'stageOrStatus',
			kind: { field: 'entityType', labels: { lead: 'Lead', request: 'Request' } },
			viewAll: { route: { name: 'MyWork' }, label: 'View all ({count})' },
			emptyText: 'No items assigned to you',
		}

		it('reads one list as one group, each item opening its own route', async () => {
			axios.get.mockResolvedValue({ data: FLAT })
			const push = jest.fn(() => Promise.resolve())
			const router = { push, resolve: (route) => ({ href: `/nc/apps/pipelinq/${route.name}/${route.params ? route.params.id : ''}` }) }
			const w = await mountQueue(FLAT_CONTENT, router)
			const lead = w.find('[data-testid="cn-work-queue-item-l1"]')
			expect(lead.classes()).toContain('cn-work-queue__item--late')
			expect(lead.text()).toContain('Lead')
			expect(lead.text()).toContain('Proposal')
			// The due date reads as a day, not as the ISO the source sends.
			expect(lead.text()).toContain('Oct 1')
			expect(lead.text()).not.toContain('2026-10-01')
			expect(w.find('[data-testid="cn-work-queue-item-r1"]').text()).toContain('Request')
			await w.find('[data-testid="cn-work-queue-item-r1"] a').trigger('click', { button: 0 })
			expect(push).toHaveBeenCalledWith({ name: 'TicketDetail', params: { id: 'r1' } })
			const viewAll = w.find('[data-testid="cn-work-queue-view-all"]')
			expect(viewAll.text()).toBe('View all (7)')
			expect(viewAll.attributes('href')).toBe('/nc/apps/pipelinq/MyWork/')
		})

		it('says nothing is waiting for an empty list, and never for a failed read', async () => {
			axios.get.mockResolvedValue({ data: { items: [], total: 0 } })
			const empty = await mountQueue(FLAT_CONTENT)
			expect(empty.find('[data-testid="cn-work-queue-empty"]').text()).toBe('No items assigned to you')
			expect(empty.find('[data-testid="cn-work-queue-view-all"]').exists()).toBe(false)

			invalidateEndpointSourceCache()
			axios.get.mockRejectedValueOnce(new Error('down'))
			const broken = await mountQueue(FLAT_CONTENT)
			expect(broken.find('[data-testid="cn-work-queue-error"]').exists()).toBe(true)
			expect(broken.find('[data-testid="cn-work-queue-empty"]').exists()).toBe(false)
			expect(broken.text()).not.toContain('0')
		})
	})

	// dossiq's Uw wachtrij (board DqYourQueue) sends dueAt as an ISO date-time.
	it('reads an ISO due date as a day and keeps text a host already wrote', async () => {
		axios.get.mockResolvedValue({ data: { groups: [{ key: 'tasks', label: 'Tasks', items: [
			{ id: 'd1', title: 'Hoorzitting inplannen', dueAt: '2099-12-07T00:00:00+00:00' },
			{ id: 'd2', title: 'Advies', dueAt: 'next week' },
		] }] } })
		const w = await mountQueue()
		const iso = w.find('[data-testid="cn-work-queue-item-d1"]').text()
		expect(iso).toContain('Dec 7, 2099')
		expect(iso).not.toContain('T00:00:00')
		expect(w.find('[data-testid="cn-work-queue-item-d2"]').text()).toContain('next week')
	})
})
