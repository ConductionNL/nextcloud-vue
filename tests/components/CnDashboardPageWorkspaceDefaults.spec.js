/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The dashboard page's workspace starts with the values its filters will hold,
 * so a widget reading a key fetches with it the first time.
 *
 * @spec openspec/changes/workspace-defaults-before-widgets/specs/dashboard-page/spec.md#requirement-a-pages-workspace-filters-hold-their-values-before-its-widgets-read
 */

import { mount } from '@vue/test-utils'
import CnDashboardPage from '@/components/CnDashboardPage/CnDashboardPage.vue'

jest.mock('gridstack', () => ({ GridStack: { init: jest.fn() } }), { virtual: true })
jest.mock('gridstack/dist/gridstack.min.css', () => ({}), { virtual: true })

const widgets = [
	{ id: 'lens', type: 'workspace-filter', content: { style: 'chips', writes: '@workspace.lens', urlKey: 'lens', default: 'all', options: [{ value: 'all' }, { value: 'tickets' }] } },
	{ id: 'scope', type: 'workspace-filter', visibleWhen: { endpoint: '/team', field: 'scopes', op: 'notEmpty' }, content: { style: 'chips', writes: '@workspace.scope', default: 'mine', seedDefault: true } },
	{ id: 'member', type: 'workspace-filter', visibleWhen: { workspace: 'scope', op: 'eq', value: 'team' }, content: { style: 'radio', writes: '@workspace.member', default: 'x' } },
]

describe('CnDashboardPage workspace defaults', () => {
	it('starts the workspace with the filters\' defaults before any widget mounts', () => {
		const wrapper = mount(CnDashboardPage, { props: { layout: [], widgets }, global: { stubs: { CnWidgetGrid: true } } })
		expect(wrapper.vm.workspaceContext).toMatchObject({ lens: 'all', scope: 'mine' })
		expect(wrapper.vm.workspaceContext.member).toBeUndefined()
	})

	it('takes a configured option from the address', () => {
		const wrapper = mount(CnDashboardPage, {
			props: { layout: [], widgets },
			global: { stubs: { CnWidgetGrid: true }, mocks: { $route: { query: { lens: 'tickets' } }, $router: { replace: jest.fn() } } },
		})
		expect(wrapper.vm.workspaceContext.lens).toBe('tickets')
	})

	it('starts empty for a page without workspace filters', () => {
		const wrapper = mount(CnDashboardPage, { props: { layout: [], widgets: [] }, global: { stubs: { CnWidgetGrid: true } } })
		expect(Object.keys(wrapper.vm.workspaceContext).filter((key) => !key.startsWith('date'))).toEqual([])
	})
})
