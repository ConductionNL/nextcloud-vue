/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * An index page can narrow its list with a segment switch beside the quick
 * filters (`segmentFilters`, board frankendesk/DqCases: Mijn zaken, Team
 * werkplekken, Alles beside the tabs Open, Afgerond, Alles). A page without
 * it renders and fetches as before.
 *
 * @spec openspec/changes/index-page-segment-switch/specs/index-page/spec.md#requirement-an-index-page-can-narrow-its-list-with-a-segment-switch-beside-the-quick-filters
 */

const mockStore = {
	collections: {},
	loading: {},
	pagination: {},
	facets: {},
	registerObjectType: jest.fn(),
	fetchCollection: jest.fn().mockResolvedValue([]),
	fetchSchema: jest.fn().mockResolvedValue({ title: 'Task', properties: {} }),
	getSchema: jest.fn(() => ({ title: 'Task', properties: {} })),
}

jest.mock('../../src/store/index.js', () => ({
	__esModule: true,
	useObjectStore: () => mockStore,
	createObjectStore: () => () => mockStore,
}))

const { mount } = require('@vue/test-utils')
const { h } = require('vue')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

// CnIndexPage renders the quick-filter bar into CnActionsBar's `#filters`
// slot, so the auto-stub must render NAMED slots for the bar to exist at all.
// VTU v1's `true` stub rendered `$options._renderChildren`, and Vue 2.6
// compiled a scope-less `<template #filters>` into ordinary children tagged
// `slot="filters"` — so named slots came along for free. In Vue 3 every slot
// is a function on `slots`, and VTU v2's auto-stub renders the DEFAULT slot
// only (`renderStubDefaultSlot`); a `#filters` subtree silently never mounts.
const CnActionsBarStub = {
	name: 'CnActionsBar',
	setup(props, { slots }) {
		return () => h('div', { class: 'cn-actions-bar-stub' }, Object.keys(slots).map((name) => slots[name]()))
	},
}

const stubs = {
	CnDataTable: true,
	CnCardGrid: true,
	CnPagination: true,
	CnActionsBar: CnActionsBarStub,
	CnContextMenu: true,
	CnRowActions: true,
	CnIndexSidebar: true,
	CnPageHeader: true,
	CnMassDeleteDialog: true,
	CnMassCopyDialog: true,
	CnMassExportDialog: true,
	CnMassImportDialog: true,
	CnDeleteDialog: true,
	CnCopyDialog: true,
	CnFormDialog: true,
	CnAdvancedFormDialog: true,
	NcLoadingIcon: true,
	NcEmptyContent: true,
	CnIcon: true,
	NcSelect: true,
}

/**
 * @param {object} propsData Component props.
 * @param {object} [route] Mocked `$route`.
 * @return {object} Vue Test Utils wrapper.
 */
function mountPage(propsData, route) {
	return mount(CnIndexPage, {
		propsData,
		stubs,
		mocks: { $route: route || { params: {}, query: {} }, $router: { push: jest.fn(), replace: jest.fn(async () => {}) } },
	})
}

/**
 * Resolve next microtask + lib's await-then-await pattern.
 *
 * @return {Promise<void>}
 */
async function flush() {
	await new Promise((resolve) => setTimeout(resolve))
}

function lastParams() {
	const calls = mockStore.fetchCollection.mock.calls
	return calls[calls.length - 1][1] || {}
}

const tabs = [
	{ label: 'Open', filter: { isFinalStatus: false }, default: true, showCount: true },
	{ label: 'Completed', filter: { isFinalStatus: true }, showCount: true },
]

const segments = [
	{ label: 'My cases', filter: { assignee: 'ines' }, default: true },
	{ label: 'Team', filter: { assignedGroup: 'digital-policy' } },
	{ label: 'All', filter: {} },
]

beforeEach(() => {
	mockStore.fetchCollection.mockClear()
})

describe('segmentFilters', () => {
	it('draws nothing and adds nothing without the option', async () => {
		const wrapper = mountPage({ title: 'Cases', register: 'dossiq', schema: 'case', quickFilters: tabs })
		await flush()
		expect(wrapper.find('[data-testid="cn-index-segment-switch"]').exists()).toBe(false)
		expect(lastParams().assignee).toBeUndefined()
		expect(lastParams().isFinalStatus).toBe(false)
	})

	it('presses the default entry and narrows with the active tab', async () => {
		const wrapper = mountPage({ title: 'Cases', register: 'dossiq', schema: 'case', quickFilters: tabs, segmentFilters: segments, segmentFiltersLabel: 'Whose cases' })
		await flush()
		const group = wrapper.find('[data-testid="cn-index-segment-switch"]')
		expect(group.exists()).toBe(true)
		expect(group.attributes('role')).toBe('group')
		expect(group.attributes('aria-label')).toBe('Whose cases')
		expect(wrapper.findAll('.cn-index-segment-switch__button').map((b) => b.text())).toEqual(['My cases', 'Team', 'All'])
		expect(wrapper.find('[data-testid="cn-index-segment-switch-0"]').attributes('aria-pressed')).toBe('true')
		expect(lastParams().assignee).toBe('ines')
		expect(lastParams().isFinalStatus).toBe(false)
	})

	it('keeps the tab when another segment is pressed, and fetches again', async () => {
		const wrapper = mountPage({ title: 'Cases', register: 'dossiq', schema: 'case', quickFilters: tabs, segmentFilters: segments })
		await flush()
		wrapper.vm.onQuickFilterChange(1)
		await flush()
		await wrapper.find('[data-testid="cn-index-segment-switch-1"]').trigger('click')
		await flush()
		expect(wrapper.vm.activeSegmentIndex).toBe(1)
		expect(lastParams().assignedGroup).toBe('digital-policy')
		expect(lastParams().assignee).toBeUndefined()
		expect(lastParams().isFinalStatus).toBe(true)
		expect(wrapper.emitted('segment-change')[0]).toEqual([1])
		expect(wrapper.vm.$router.replace).toHaveBeenCalledWith({ query: { _segment: '1' } })
	})

	it('opens on the entry the route names', async () => {
		const wrapper = mountPage({ title: 'Cases', register: 'dossiq', schema: 'case', quickFilters: tabs, segmentFilters: segments }, { params: {}, query: { _segment: '2' } })
		await flush()
		expect(wrapper.vm.activeSegmentIndex).toBe(2)
		expect(lastParams().assignee).toBeUndefined()
		expect(lastParams().assignedGroup).toBeUndefined()
	})

	it('counts the tabs within the pressed segment', async () => {
		const wrapper = mountPage({ title: 'Cases', register: 'dossiq', schema: 'case', quickFilters: tabs, segmentFilters: segments })
		await flush()
		expect(JSON.parse(wrapper.vm.countRequestKey).g).toEqual({ assignee: 'ines' })
		await wrapper.find('[data-testid="cn-index-segment-switch-2"]').trigger('click')
		await flush()
		expect(JSON.parse(wrapper.vm.countRequestKey).g).toEqual({})
	})
})
