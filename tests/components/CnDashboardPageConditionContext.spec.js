/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A dashboard widget's `visibleWhen` endpoint reads with the page's token
 * context: `@workspace.<key>` holds the value the widget it gates reads (the
 * seeded `scope: mine`, not an empty string), and a changed page value the
 * condition names reads it again.
 *
 * @spec openspec/changes/dashboard-conditions-read-the-page-context/specs/visible-when-reads/spec.md#requirement-a-dashboard-condition-reads-with-the-page-context
 */

import { flushPromises, mount } from '@vue/test-utils'
import CnDashboardPage from '@/components/CnDashboardPage/CnDashboardPage.vue'
import { conditionTokenValues, readVisibleWhenValue } from '@/utils/visibleWhen.js'

jest.mock('gridstack', () => ({ GridStack: { init: jest.fn() } }), { virtual: true })
jest.mock('gridstack/dist/gridstack.min.css', () => ({}), { virtual: true })
jest.mock('@/utils/visibleWhen.js', () => ({
	...jest.requireActual('@/utils/visibleWhen.js'),
	readVisibleWhenValue: jest.fn(),
}))

const ITEMS = '/apps/x/api/items?bucket=today&scope=@workspace.scope&member=@workspace.member'

const widgets = [
	{ id: 'scope', type: 'workspace-filter', content: { style: 'chips', writes: '@workspace.scope', default: 'mine', seedDefault: true } },
	{ id: 'today', type: 'record-list', visibleWhen: { endpoint: ITEMS, field: 'items', op: 'notEmpty' }, content: {} },
	{ id: 'plain', type: 'record-list', visibleWhen: { endpoint: '/apps/x/api/flag', field: 'on', op: 'eq', value: true }, content: {} },
]

function mountPage() {
	return mount(CnDashboardPage, { props: { layout: [], widgets }, global: { stubs: { CnWidgetGrid: true } } })
}

const readsOf = (cond) => readVisibleWhenValue.mock.calls.filter(([c]) => c && c.endpoint === cond.endpoint)

describe('CnDashboardPage: conditions read with the page context', () => {
	beforeEach(() => {
		readVisibleWhenValue.mockReset()
		readVisibleWhenValue.mockResolvedValue([])
	})

	it('hands the condition read the page workspace, seeded before the first read', async () => {
		mountPage()
		await flushPromises()
		const [[, ctx]] = readsOf(widgets[1].visibleWhen)
		expect(ctx.workspace).toMatchObject({ scope: 'mine' })
	})

	it('reads a condition again when a page value it names changes, and only that one', async () => {
		const wrapper = mountPage()
		await flushPromises()
		expect(readsOf(widgets[1].visibleWhen)).toHaveLength(1)
		expect(readsOf(widgets[2].visibleWhen)).toHaveLength(1)

		wrapper.vm.workspaceContext.scope = 'team'
		await flushPromises()
		expect(readsOf(widgets[1].visibleWhen)).toHaveLength(2)
		expect(readsOf(widgets[1].visibleWhen)[1][1].workspace.scope).toBe('team')
		expect(readsOf(widgets[2].visibleWhen)).toHaveLength(1)
	})

	it('does not read again when a page value no condition names changes', async () => {
		const wrapper = mountPage()
		await flushPromises()
		wrapper.vm.workspaceContext.lens = 'tickets'
		await flushPromises()
		expect(readVisibleWhenValue).toHaveBeenCalledTimes(2)
	})
})

describe('conditionTokenValues', () => {
	it('lists the page values a condition names', () => {
		const cond = { endpoint: ITEMS + '&c=@config.currency&p=@page.lens', field: 'items', op: 'notEmpty' }
		expect(conditionTokenValues(cond, { workspace: { scope: 'mine', lens: 'all' }, config: { currency: 'EUR' } })).toEqual({
			'@workspace.scope': 'mine',
			'@workspace.member': null,
			'@config.currency': 'EUR',
			'@page.lens': 'all',
		})
	})

	it('is empty for a condition without page tokens, or none at all', () => {
		expect(conditionTokenValues({ endpoint: '/a', field: 'b' }, { workspace: { scope: 'mine' } })).toEqual({})
		expect(conditionTokenValues(null, {})).toEqual({})
	})
})
