/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A page view shown by the reader's role: `visibleIf` on a view is the same
 * test a menu entry takes, against the manifest runtime, and needs no
 * request. `visibleWhen` views keep reading their condition as before.
 *
 * @spec openspec/specs/view-switch-containers/spec.md#requirement-a-view-can-be-offered-by-the-readers-role-without-a-request
 */
jest.mock('gridstack', () => ({ GridStack: { init: jest.fn() } }), { virtual: true })
jest.mock('gridstack/dist/gridstack.min.css', () => ({}), { virtual: true })
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(async () => ({ data: {} })), put: jest.fn(async () => ({ data: {} })) },
}))

const mockConditionReads = []
jest.mock('../../src/utils/visibleWhen.js', () => {
	const actual = jest.requireActual('../../src/utils/visibleWhen.js')
	return {
		...actual,
		evaluateVisibleWhen: jest.fn(async (cond) => {
			mockConditionReads.push(cond.endpoint)
			return cond.endpoint === '/yes'
		}),
	}
})

import { mount } from '@vue/test-utils'
import CnDashboardPage from '../../src/components/CnDashboardPage/CnDashboardPage.vue'

const HEADS = { 'user.primaryRole': { in: ['administration-manager', 'team-lead', 'admin'] } }

const stubs = {
	CnDashboardGrid: { props: ['layout'], template: '<div class="grid" />' },
	CnWidgetWrapper: { template: '<div><slot /></div>' },
	NcButton: { template: '<button><slot /></button>' },
	NcEmptyContent: { template: '<div />' },
	NcLoadingIcon: { template: '<div />' },
	CnActionsMenu: { template: '<div />' },
	CnBuildiqEditButton: { template: '<div />' },
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

/**
 * Mount a dashboard with the given views and the reader's role.
 *
 * @param {Array<object>} views The page views.
 * @param {string|null} role The reader's primary role, or null for no runtime.
 * @return {object} The wrapper.
 */
function mountWith(views, role) {
	const manifest = role === null ? { pages: [] } : { pages: [], runtime: { user: { primaryRole: role } } }
	return mount(CnDashboardPage, {
		propsData: { title: 'Dashboard', pageId: 'dash', appId: 'learniq', widgets: [], layout: [], views },
		global: {
			stubs,
			provide: { cnManifest: manifest },
			mocks: { $route: { name: 'Dashboard', query: {} }, $router: { replace: jest.fn(async () => {}), push: jest.fn() } },
		},
	})
}

const view = (id, extra = {}) => ({ id, label: id, widgets: [], layout: [], ...extra })
const offered = (wrapper) => wrapper.vm.normalizedViews.map((v) => v.id)

beforeEach(() => {
	mockConditionReads.length = 0
	localStorage.clear()
})

describe('pageViews: a view shown by the reader\'s role', () => {
	it('offers a view whose visibleIf holds without any condition request', async () => {
		const wrapper = mountWith([view('mine'), view('school', { visibleIf: HEADS })], 'team-lead')
		expect(offered(wrapper)).toEqual(['mine', 'school'])
		await flush()
		expect(mockConditionReads).toEqual([])
	})

	it('leaves out a view whose visibleIf fails, and never reads its visibleWhen', async () => {
		const wrapper = mountWith([
			view('mine'),
			view('school', { visibleIf: HEADS, visibleWhen: { endpoint: '/yes', field: 'x', op: 'eq', value: 1 } }),
		], 'instructor')
		await flush()
		expect(offered(wrapper)).toEqual(['mine'])
		expect(mockConditionReads).toEqual([])
	})

	it('leaves out a role-gated view when the manifest has no runtime (fail-safe)', async () => {
		const wrapper = mountWith([view('mine'), view('school', { visibleIf: HEADS })], null)
		expect(offered(wrapper)).toEqual(['mine'])
	})

	it('keeps reading visibleWhen views as before', async () => {
		const wrapper = mountWith([
			view('yes', { visibleWhen: { endpoint: '/yes', field: 'x', op: 'eq', value: 1 } }),
			view('no', { visibleWhen: { endpoint: '/no', field: 'x', op: 'eq', value: 1 } }),
		], 'instructor')
		await flush()
		expect(mockConditionReads.sort()).toEqual(['/no', '/yes'])
		expect(offered(wrapper)).toEqual(['yes'])
	})
})

describe('app-manifest v2: visibleIf on a view (2.276.0)', () => {
	const { validateManifest } = jest.requireActual('../../src/utils/validateManifest.js')
	const schemaUrl = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'
	const withView = (extra) => ({
		$schema: schemaUrl,
		version: '2.0.0',
		menu: [],
		pages: [{ id: 'Dashboard', route: '/', type: 'dashboard', title: 'Today', config: { widgets: [], layout: [], views: [{ id: 'school', label: 'School', widgets: [], layout: [], ...extra }] } }],
	})

	it('accepts a role test on a view', () => {
		expect(validateManifest(withView({ visibleIf: HEADS })).valid).toBe(true)
	})

	it('still refuses an unknown key on a view', () => {
		expect(validateManifest(withView({ visibleIff: HEADS })).valid).toBe(false)
	})
})
