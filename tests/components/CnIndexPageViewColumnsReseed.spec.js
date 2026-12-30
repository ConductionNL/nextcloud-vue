// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/**
 * A self-fetching index page seeds its visible-column set from the columns it
 * declares. When those columns change after it opened (a saved view lays its
 * own `columns` over the page, leaving the view puts the page's back), the set
 * follows, unless the person changed it in the Columns tab.
 *
 * @spec openspec/changes/archive/2026-12-05-saved-view-columns-show/specs/index-page/spec.md
 */

const mockStore = require('vue').reactive({
	collections: {},
	loading: {},
	pagination: {},
	facets: {},
	registerObjectType: jest.fn(),
	fetchCollection: jest.fn().mockResolvedValue([]),
	fetchSchema: jest.fn().mockResolvedValue(null),
	getSchema: jest.fn(() => ({
		title: 'Case',
		properties: {
			title: { type: 'string', title: 'Title' },
			caseType: { type: 'string', title: 'Case type' },
			assignedGroup: { type: 'string', title: 'Team' },
			properties: { type: 'object', title: 'Answers' },
			status: { type: 'string', title: 'Status' },
		},
	})),
})

jest.mock('../../src/store/index.js', () => ({
	__esModule: true,
	useObjectStore: () => mockStore,
	createObjectStore: () => () => mockStore,
}))

const { mount } = require('@vue/test-utils')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default
const { configuredVisibleColumnKeys } = require('../../src/components/CnIndexPage/useSelfFetchList.js')

const flush = () => new Promise((resolve) => setTimeout(resolve))

const stubs = {
	CnDataTable: true,
	CnCardGrid: true,
	CnPagination: true,
	CnActionsBar: true,
	CnContextMenu: true,
	CnRowActions: true,
	CnIndexSidebar: true,
	CnPageHeader: true,
	NcLoadingIcon: true,
	NcEmptyContent: true,
	CnIcon: true,
}

const pageColumns = ['title', 'caseType', 'status', 'assignedGroup']
const viewColumns = [
	{ key: 'title', label: 'Zaak' },
	{ key: 'properties', label: 'Onderneming', formatter: 'caseAnswer', formatterOptions: { name: 'handelsnaam' } },
	{ key: 'properties', label: 'KVK-nummer', formatter: 'caseAnswer', formatterOptions: { name: 'kvkNummer' } },
	{ key: 'status', label: 'Status' },
]

const labelsOf = (wrapper) => wrapper.vm.tableColumns.map((c) => (typeof c === 'string' ? c : c.label || c.key))

/**
 * @param {object} propsData Props.
 * @return {object} The wrapper.
 */
function mountPage(propsData) {
	return mount(CnIndexPage, {
		propsData: { title: 'Cases', register: 'dossiq', schema: 'case', ...propsData },
		stubs,
		mocks: { $route: { params: {}, query: {} }, $router: { push: jest.fn(), replace: jest.fn(() => Promise.resolve()) } },
	})
}

describe('configuredVisibleColumnKeys', () => {
	it('lists the declared keys that start visible, in order', () => {
		expect(configuredVisibleColumnKeys(['a', { key: 'b' }, { key: 'c', hidden: true }, null, { label: 'x' }])).toEqual(['a', 'b'])
	})

	it('reads no columns as none', () => {
		expect(configuredVisibleColumnKeys(undefined)).toEqual([])
		expect(configuredVisibleColumnKeys('title')).toEqual([])
	})
})

describe('the visible columns follow the page columns', () => {
	it('shows a view\'s columns once the view lays them over the page', async () => {
		const wrapper = mountPage({ columns: pageColumns })
		await flush()
		expect(wrapper.vm.isSelfFetchMode).toBe(true)
		await wrapper.setProps({ columns: viewColumns })
		await flush()
		expect(labelsOf(wrapper)).toEqual(['Zaak', 'Onderneming', 'KVK-nummer', 'Status'])
	})

	it('puts the page\'s columns back when the view is left', async () => {
		const wrapper = mountPage({ columns: pageColumns })
		await flush()
		await wrapper.setProps({ columns: viewColumns })
		await flush()
		await wrapper.setProps({ columns: pageColumns })
		await flush()
		expect(wrapper.vm.effectiveVisibleColumns).toEqual(pageColumns)
	})

	it('keeps the set the person chose in the Columns tab', async () => {
		const wrapper = mountPage({ columns: pageColumns })
		await flush()
		wrapper.vm.onColumnsEvent(['title', 'status'])
		await wrapper.setProps({ columns: viewColumns })
		await flush()
		expect(wrapper.vm.effectiveVisibleColumns).toEqual(['title', 'status'])
	})
})
