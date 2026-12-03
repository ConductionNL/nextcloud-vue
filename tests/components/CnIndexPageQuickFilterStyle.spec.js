/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * `quickFilterStyle: "tabs"` draws the quick filters as underlined tabs, a
 * tablist in every look (board frankendesk/DqCases); the chips stay the
 * default.
 *
 * @spec openspec/changes/quick-filter-tabs-style/specs/index-page/spec.md#requirement-quick-filters-can-draw-as-underlined-tabs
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

const tabs = [
	{ label: 'Open', filter: { isFinalStatus: false }, default: true },
	{ label: 'Completed', filter: { isFinalStatus: true } },
	{ label: 'All', filter: {} },
]

const CnQuickFilterBar = require('../../src/components/CnQuickFilterBar/CnQuickFilterBar.vue').default
const { savedViewOverrides, SAVED_VIEW_CONFIG_KEYS } = require('../../src/utils/savedViewOverrides.js')

/**
 * @param {object} extra Extra props.
 * @return {Promise<object>} The page.
 */
async function pageWith(extra) {
	const wrapper = mountPage({ title: 'My cases', register: 'dossiq', schema: 'case', quickFilters: tabs, ...extra })
	await flush()
	return wrapper
}

/**
 * @param {object} props Bar props.
 * @param {string} [look] The injected look.
 * @return {object} The bar.
 */
function mountBar(props, look) {
	return mount(CnQuickFilterBar, {
		props: { tabs, activeIndex: 0, ...props },
		global: { provide: { cnLook: look || 'nextcloud' }, stubs: { CnIcon: true, NcPopover: true, NcSelect: true } },
	})
}

describe('quickFilterStyle tabs', () => {
	it('passes the chips style by default', async () => {
		const wrapper = await pageWith({})
		expect(wrapper.findComponent({ name: 'CnQuickFilterBar' }).props('variant')).toBe('chips')
	})

	it('passes the tabs style to the bar in the toolbar', async () => {
		const wrapper = await pageWith({ quickFilterStyle: 'tabs' })
		expect(wrapper.findComponent({ name: 'CnQuickFilterBar' }).props('variant')).toBe('tabs')
	})

	it('passes the tabs style to the bar on its own row', async () => {
		const wrapper = await pageWith({ quickFilterStyle: 'tabs', quickFilterPlacement: 'row' })
		const row = wrapper.find('[data-testid="cn-index-page-quick-filter-row"]')
		expect(row.findComponent({ name: 'CnQuickFilterBar' }).props('variant')).toBe('tabs')
	})

	it('rejects an unknown style', () => {
		expect(CnIndexPage.props.quickFilterStyle.validator('pills')).toBe(false)
		expect(CnQuickFilterBar.props.variant.validator('underline')).toBe(false)
	})

	it('lets a saved view carry its own style', () => {
		expect(SAVED_VIEW_CONFIG_KEYS).toContain('quickFilterStyle')
		expect(savedViewOverrides({ overrides: { quickFilterStyle: 'tabs' } })).toEqual({ quickFilterStyle: 'tabs' })
	})
})

describe('CnQuickFilterBar variant tabs', () => {
	it('marks the bar as tabs', () => {
		const bar = mountBar({ variant: 'tabs' })
		expect(bar.find('.cn-quick-filter-bar').classes()).toContain('cn-quick-filter-bar--tabs')
	})

	it('draws no tabs class for chips', () => {
		const bar = mountBar({})
		expect(bar.find('.cn-quick-filter-bar').classes()).not.toContain('cn-quick-filter-bar--tabs')
	})

	it('stays a tablist in the board look', () => {
		const bar = mountBar({ variant: 'tabs' }, 'board')
		expect(bar.find('.cn-quick-filter-bar__tabs').attributes('role')).toBe('tablist')
		const buttons = bar.findAll('.cn-quick-filter-bar__tab')
		expect(buttons[0].attributes('role')).toBe('tab')
		expect(buttons[0].attributes('aria-selected')).toBe('true')
		expect(buttons[1].attributes('aria-selected')).toBe('false')
		expect(buttons[0].attributes('aria-pressed')).toBeUndefined()
	})

	it('keeps the board look chips a group of pressed buttons', () => {
		const bar = mountBar({}, 'board')
		expect(bar.find('.cn-quick-filter-bar__tabs').attributes('role')).toBe('group')
		expect(bar.findAll('.cn-quick-filter-bar__tab')[0].attributes('aria-pressed')).toBe('true')
	})
})
