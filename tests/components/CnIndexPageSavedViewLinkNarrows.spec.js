/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A link that names a saved view and carries a filter opens the view narrowed
 * by that filter (dossiq /queue?caseType=<id> redirects to
 * /cases?savedView=default:team-queue&caseType=<id>). Applying the view used to
 * replace the whole filter set with the view's, so the link's case type was lost.
 *
 * @spec openspec/changes/saved-view-link-narrows/specs/saved-view-link-narrows/spec.md#requirement-a-links-own-filters-narrow-the-view-it-names
 */

const mockStore = {
	collections: {},
	loading: {},
	pagination: {},
	facets: {},
	registerObjectType: jest.fn(),
	fetchCollection: jest.fn().mockResolvedValue([]),
	fetchSchema: jest.fn().mockResolvedValue({ title: 'Case', properties: {} }),
	getSchema: jest.fn(() => ({ title: 'Case', properties: {} })),
}

jest.mock('../../src/store/index.js', () => ({
	__esModule: true,
	useObjectStore: () => mockStore,
	createObjectStore: () => () => mockStore,
}))
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn().mockResolvedValue({ data: { results: [] } }), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => path }))
jest.mock('@nextcloud/auth', () => ({ getCurrentUser: jest.fn(() => ({ uid: 'pieter' })) }))

const { mount } = require('@vue/test-utils')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

const stubs = {
	CnDataTable: true,
	CnCardGrid: true,
	CnPagination: true,
	CnActionsBar: true,
	CnContextMenu: true,
	CnRowActions: true,
	CnIndexSidebar: true,
	CnPageHeader: true,
	CnIcon: true,
	NcLoadingIcon: true,
	NcEmptyContent: true,
}

const DEFAULTS = [
	{ slug: 'team-queue', name: 'Queue', filters: { assignee: 'IS NULL', status: 'open' } },
]

const flush = () => new Promise((resolve) => setTimeout(resolve))

/**
 * Mount the page on /cases with the given query.
 *
 * @param {object} query The route query.
 * @return {{wrapper: object, replace: jest.Mock}} The page and the replace mock.
 */
function mountOn(query) {
	const replace = jest.fn(() => Promise.resolve())
	const wrapper = mount(CnIndexPage, {
		propsData: { title: 'Cases', register: 'dossiq', schema: 'case', allowSavedViews: true, defaultSavedViews: DEFAULTS },
		stubs,
		mocks: {
			$route: { name: 'Cases', params: {}, query },
			$router: { push: jest.fn(), replace },
		},
	})
	return { wrapper, replace }
}

const lastQuery = (replace) => replace.mock.calls[replace.mock.calls.length - 1][0].query

describe('CnIndexPage narrows a saved view by the filters its link carries', () => {
	beforeEach(() => {
		jest.clearAllMocks()
	})

	it('lays the link\'s case type over the view\'s filters and keeps naming the view', async () => {
		const { wrapper, replace } = mountOn({ savedView: 'default:team-queue', caseType: 'ct-1' })
		await flush()
		wrapper.vm.applySavedViewFromRoute()
		await flush()
		expect(wrapper.vm.appliedSavedViewId).toBe('default:team-queue')
		const query = lastQuery(replace)
		expect(query.caseType).toBe('ct-1')
		expect(query.assignee).toBe('IS NULL')
		expect(query.status).toBe('open')
		expect(query.savedView).toBe('default:team-queue')
	})

	it('lets the link win on a key the view also filters on', async () => {
		const { wrapper, replace } = mountOn({ savedView: 'default:team-queue', status: 'paused' })
		await flush()
		wrapper.vm.applySavedViewFromRoute()
		await flush()
		expect(lastQuery(replace).status).toBe('paused')
		expect(lastQuery(replace).assignee).toBe('IS NULL')
	})

	it('reads neither reserved keys nor savedView as a narrowing filter', async () => {
		const { wrapper, replace } = mountOn({ savedView: 'default:team-queue', _page: '3', contentSearch: '1' })
		await flush()
		wrapper.vm.applySavedViewFromRoute()
		await flush()
		const query = lastQuery(replace)
		expect(Object.keys(query).filter((key) => !key.startsWith('_')).sort()).toEqual(['assignee', 'savedView', 'status'])
	})

	it('applies the view as saved from a link that names only the view', async () => {
		const { wrapper, replace } = mountOn({ savedView: 'default:team-queue' })
		await flush()
		wrapper.vm.applySavedViewFromRoute()
		await flush()
		expect(lastQuery(replace)).toEqual({ assignee: 'IS NULL', status: 'open', savedView: 'default:team-queue' })
	})

	it('leaves a view applied from the toolbar unnarrowed by the current address', async () => {
		const { wrapper, replace } = mountOn({ caseType: 'ct-1' })
		await flush()
		wrapper.vm.onApplySavedView(wrapper.vm.defaultFilterViews[0])
		await flush()
		expect(lastQuery(replace).caseType).toBeUndefined()
	})
})
