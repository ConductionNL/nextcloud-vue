/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * An index page can filter on a field with a select before the search
 * (`filterSelects`, board frankendesk/DqCases: Zaaktype: Alle). A page
 * without it renders and fetches as before.
 *
 * @spec openspec/changes/archive/2026-12-05-index-page-filter-selects/specs/index-page/spec.md#requirement-an-index-page-can-filter-on-a-field-with-a-select-before-the-search
 */

const mockFetchReferenceObjects = jest.fn()
jest.mock('../../src/utils/boardReferenceColumns.js', () => ({
	...jest.requireActual('../../src/utils/boardReferenceColumns.js'),
	fetchReferenceObjects: (...args) => mockFetchReferenceObjects(...args),
}))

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

const schemaWithRef = {
	title: 'Case',
	properties: {
		caseType: { type: 'string', title: 'Case type', $ref: '#/components/schemas/caseType' },
		priority: { type: 'string', title: 'Priority', enum: ['low', 'high'] },
	},
}

beforeEach(() => {
	mockStore.fetchCollection.mockClear()
	mockFetchReferenceObjects.mockReset()
	mockFetchReferenceObjects.mockResolvedValue([
		{ id: 'ct-2', title: 'Shared workplace' },
		{ id: 'ct-1', title: 'Onboarding' },
	])
})

describe('filterSelects', () => {
	it('draws nothing and fetches no options without the option', async () => {
		const wrapper = mountPage({ title: 'Cases', register: 'dossiq', schema: 'case' })
		await flush()
		expect(wrapper.find('.cn-index-page__filter-select').exists()).toBe(false)
		expect(mockFetchReferenceObjects).not.toHaveBeenCalled()
		expect(lastParams().caseType).toBeUndefined()
	})

	it('draws the declared options after the label and All, and filters on a choice', async () => {
		const wrapper = mountPage({
			title: 'Cases',
			register: 'dossiq',
			schema: 'case',
			filterSelects: [{ field: 'channel', label: 'Channel', allLabel: 'Every channel', options: [{ value: 'email', label: 'E-mail' }, { value: 'phone', label: 'Phone' }] }],
		})
		await flush()
		const control = wrapper.find('[data-testid="cn-filter-select-channel"]')
		expect(control.find('.cn-index-page__filter-select-label').text()).toBe('Channel:')
		expect(control.findAll('option').map((option) => option.text())).toEqual(['Every channel', 'E-mail', 'Phone'])
		await control.find('select').setValue('phone')
		await flush()
		expect(lastParams().channel).toBe('phone')
		expect(wrapper.vm.filterSelectControls[0].value).toBe('phone')
		await control.find('select').setValue('')
		await flush()
		expect(lastParams().channel).toBeUndefined()
		expect(mockFetchReferenceObjects).not.toHaveBeenCalled()
	})

	it('offers the referenced records by title, sorted, and the enum of an enum field', async () => {
		mockStore.getSchema.mockReturnValue(schemaWithRef)
		mockStore.fetchSchema.mockResolvedValue(schemaWithRef)
		const wrapper = mountPage({
			title: 'Cases',
			register: 'dossiq',
			schema: 'case',
			filterSelects: [{ field: 'caseType' }, { field: 'priority' }],
		})
		await flush()
		await flush()
		expect(mockFetchReferenceObjects).toHaveBeenCalledWith(expect.objectContaining({ register: 'dossiq', schema: 'caseType' }))
		const controls = wrapper.vm.filterSelectControls
		expect(controls.map((control) => control.label)).toEqual(['Case type:', 'Priority:'])
		expect(controls[0].options).toEqual([{ value: 'ct-1', label: 'Onboarding' }, { value: 'ct-2', label: 'Shared workplace' }])
		expect(controls[1].options.map((option) => option.value)).toEqual(['low', 'high'])
		expect(mockFetchReferenceObjects).toHaveBeenCalledTimes(1)
		mockStore.getSchema.mockReturnValue({ title: 'Task', properties: {} })
		mockStore.fetchSchema.mockResolvedValue({ title: 'Task', properties: {} })
	})

	it('reads options from an explicit source with its label field', async () => {
		mockFetchReferenceObjects.mockResolvedValue([{ id: 's-1', name: 'Intake' }])
		const wrapper = mountPage({
			title: 'Cases',
			register: 'dossiq',
			schema: 'case',
			filterSelects: [{ field: 'status', source: { schema: 'statusType', labelField: 'name' } }],
		})
		await flush()
		await flush()
		expect(mockFetchReferenceObjects).toHaveBeenCalledWith(expect.objectContaining({ register: 'dossiq', schema: 'statusType' }))
		expect(wrapper.vm.filterSelectControls[0].options).toEqual([{ value: 's-1', label: 'Intake' }])
	})

	it('labels the choices from a label template over several fields, sorted by it', async () => {
		mockFetchReferenceObjects.mockResolvedValue([
			{ id: 'e-2', firstName: 'Wilco', lastName: 'Louwerse' },
			{ id: 'e-1', firstName: 'Barry', lastName: 'Brands' },
			{ id: 'e-3', title: 'Unnamed' },
		])
		const wrapper = mountPage({
			title: 'Cases',
			register: 'humaniq',
			schema: 'changeRequest',
			filterSelects: [{ field: 'employeeId', source: { schema: 'Employee', labelTemplate: '{firstName} {lastName}' } }],
		})
		await flush()
		await flush()
		expect(wrapper.vm.filterSelectControls[0].options).toEqual([
			{ value: 'e-1', label: 'Barry Brands' },
			{ value: 'e-3', label: 'Unnamed' },
			{ value: 'e-2', label: 'Wilco Louwerse' },
		])
	})

	it('a quickFilters entry shows the quick filter in force and picks one, without All', async () => {
		const wrapper = mountPage({
			title: 'Cases',
			register: 'dossiq',
			schema: 'case',
			quickFilters: [
				{ label: 'Open', filter: { isFinalStatus: false }, default: true },
				{ label: 'Completed', filter: { isFinalStatus: true } },
			],
			filterSelects: [{ kind: 'quickFilters', label: 'Status' }],
		})
		await flush()
		const control = wrapper.find('[data-testid="cn-filter-select-quick-filters-0"]')
		expect(control.find('.cn-index-page__filter-select-label').text()).toBe('Status:')
		expect(control.findAll('option').map((option) => option.text())).toEqual(['Open', 'Completed'])
		expect(wrapper.vm.filterSelectControls[0].value).toBe('0')
		await control.find('select').setValue('1')
		await flush()
		expect(wrapper.vm.activeQuickFilterIndex).toBe(1)
		expect(wrapper.vm.filterSelectControls[0].value).toBe('1')
		expect(String(lastParams().isFinalStatus)).toBe('true')
	})

	it('a sort entry shows the order in force and sorts by a choice, without All', async () => {
		const wrapper = mountPage({
			title: 'Cases',
			register: 'dossiq',
			schema: 'case',
			sortKey: 'deadline',
			sortOrder: 'asc',
			filterSelects: [{ kind: 'sort', label: 'Sort', options: [{ value: 'deadline', label: 'Deadline' }, { value: 'newest', label: 'Newest', order: '-createdAt' }] }],
		})
		await flush()
		const control = wrapper.find('[data-testid="cn-filter-select-sort-0"]')
		expect(control.find('.cn-index-page__filter-select-label').text()).toBe('Sort:')
		expect(control.findAll('option').map((option) => option.text())).toEqual(['Deadline', 'Newest'])
		await control.find('select').setValue('newest')
		await flush()
		expect(wrapper.vm.currentSortKeys[0]).toEqual(expect.objectContaining({ key: 'createdAt', order: 'desc' }))
		expect(wrapper.vm.filterSelectControls[0].value).toBe('newest')
	})

	it('ignores an entry of an unknown kind without a field', async () => {
		const wrapper = mountPage({ title: 'Cases', register: 'dossiq', schema: 'case', filterSelects: [{ kind: 'other' }] })
		await flush()
		expect(wrapper.find('.cn-index-page__filter-select').exists()).toBe(false)
	})
})
