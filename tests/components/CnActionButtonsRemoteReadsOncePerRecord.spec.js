/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A header action's endpoint condition is asked once per record: a detail page
 * replaces its object context when the record loads, when its visibility rows
 * arrive and when a lock is taken for an edit, and each refresh used to ask the
 * endpoint again (a dossiq case read `/lifecycle` three times as its Edit
 * dialog opened).
 *
 * @spec openspec/specs/action-buttons/spec.md#requirement-a-header-actions-remote-conditions-are-read-once-per-record
 */
import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import CnActionButtons from '../../src/components/CnActionButtons/CnActionButtons.vue'

/**
 * Let the async visibility pass finish.
 *
 * @return {Promise<void>}
 */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const actions = [
	{
		id: 'request-information',
		label: 'Ask for missing information',
		type: 'navigate',
		route: 'Cases',
		visibleWhen: {
			all: [
				{ field: 'isFinalStatus', op: 'neq', value: true },
				{ endpoint: '/apps/dossiq/api/case/@objectId/lifecycle', field: 'suspended', op: 'eq', value: false },
			],
		},
	},
]

// The memo is shared across bars and tests, so each test works on its own record.
let seq = 0
let rid = 'c-0'
const record = (extra = {}) => ({ id: rid, title: 'Case', isFinalStatus: false, '@self': { id: rid, locked: null, updated: '2026-11-25T03:00:00Z' }, ...extra })

/**
 * Mount the bar on a page whose object context the test replaces.
 *
 * @return {{wrapper: object, ctx: object}} The bar and its context.
 */
function mountOnPage() {
	const ctx = ref({ objectId: rid, object: record(), register: 'dossiq', schema: 'case' })
	const wrapper = mount(CnActionButtons, {
		propsData: { actions },
		provide: { cnObjectContext: ctx },
		mocks: { $router: { push: jest.fn() } },
	})
	return { wrapper, ctx }
}

/**
 * How many times the lifecycle endpoint was asked.
 *
 * @return {number} The count.
 */
const lifecycleReads = () => global.fetch.mock.calls.filter(([url]) => String(url).includes('/lifecycle')).length

describe('CnActionButtons: remote conditions are read once per record', () => {
	beforeEach(() => {
		rid = `c-${++seq}`
		global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ suspended: false }) }))
	})

	afterEach(() => {
		delete global.fetch
	})

	it('asks the endpoint once while the page refreshes the same record and takes its lock', async () => {
		const { wrapper, ctx } = mountOnPage()
		await flush()
		ctx.value = { ...ctx.value, object: record(), context: { caseType: { id: 't-1' } } }
		await flush()
		ctx.value = { ...ctx.value, object: record({ '@self': { id: rid, locked: { user: 'pieter' }, updated: '2026-11-25T03:00:00Z' } }) }
		await flush()

		expect(lifecycleReads()).toBe(1)
		expect(wrapper.vm.visibleActions.map((a) => a.id)).toEqual(['request-information'])
	})

	it('asks once for two bars on the same record, one more after an action on either', async () => {
		const first = mountOnPage()
		const ctx = first.ctx
		const second = mount(CnActionButtons, {
			propsData: { actions },
			provide: { cnObjectContext: ctx },
			mocks: { $router: { push: jest.fn() } },
		})
		await flush()
		expect(lifecycleReads()).toBe(1)

		second.vm.onActionClick({ id: 'other', type: 'navigate', route: 'Cases', label: 'Other' })
		ctx.value = { ...ctx.value, object: record() }
		await flush()
		expect(lifecycleReads()).toBe(2)
	})

	it('asks again when the record itself changed', async () => {
		const { ctx } = mountOnPage()
		await flush()
		ctx.value = { ...ctx.value, object: record({ title: 'Renamed' }) }
		await flush()

		expect(lifecycleReads()).toBe(2)
	})

	it('asks again after an action ran, which may change what the endpoint answers', async () => {
		const { wrapper, ctx } = mountOnPage()
		await flush()
		wrapper.vm.onActionClick({ id: 'other', type: 'navigate', route: 'Cases', label: 'Other' })
		ctx.value = { ...ctx.value, object: record() }
		await flush()

		expect(lifecycleReads()).toBe(2)
	})

	it('asks again after a refused read', async () => {
		global.fetch = jest.fn(async () => ({ ok: false, status: 503, json: async () => ({}) }))
		const { wrapper, ctx } = mountOnPage()
		await flush()
		expect(wrapper.vm.visibleActions).toEqual([])
		ctx.value = { ...ctx.value, context: {} }
		await flush()

		expect(lifecycleReads()).toBe(2)
	})

	describe('a condition whose url names no record', () => {
		const rebindActions = [
			{
				id: 'case-rebind',
				label: 'Change type or version',
				type: 'navigate',
				route: 'Cases',
				visibleWhen: { endpoint: '/apps/dossiq/api/rebind/permission', field: 'mayRebind', op: 'eq', value: true },
			},
		]
		const rebindReads = () => global.fetch.mock.calls.filter(([url]) => String(url).includes('/rebind/permission')).length

		beforeEach(() => {
			global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ mayRebind: true }) }))
		})

		/**
		 * Mount a bar on a page whose record has not loaded yet.
		 *
		 * @return {{wrapper: object, ctx: object}} The bar and its context.
		 */
		function mountBeforeLoad() {
			const ctx = ref({})
			const wrapper = mount(CnActionButtons, {
				propsData: { actions: rebindActions },
				provide: { cnObjectContext: ctx },
				mocks: { $router: { push: jest.fn() } },
			})
			return { wrapper, ctx }
		}

		it('is asked once across the pass before the record loads and the pass after', async () => {
			const { wrapper, ctx } = mountBeforeLoad()
			await flush()
			ctx.value = { objectId: rid, object: record(), register: 'dossiq', schema: 'case' }
			await flush()

			expect(rebindReads()).toBe(1)
			expect(wrapper.vm.visibleActions.map((a) => a.id)).toEqual(['case-rebind'])
			wrapper.unmount()
		})

		it('is asked again after an action ran', async () => {
			const { wrapper, ctx } = mountBeforeLoad()
			ctx.value = { objectId: rid, object: record(), register: 'dossiq', schema: 'case' }
			await flush()
			wrapper.vm.onActionClick({ id: 'other', type: 'navigate', route: 'Cases', label: 'Other' })
			ctx.value = { ...ctx.value, object: record() }
			await flush()

			expect(rebindReads()).toBe(2)
			wrapper.unmount()
		})

		it('is asked afresh once every bar has gone', async () => {
			const first = mountBeforeLoad()
			await flush()
			first.wrapper.unmount()
			const second = mountBeforeLoad()
			await flush()

			expect(rebindReads()).toBe(2)
			second.wrapper.unmount()
		})
	})
})
