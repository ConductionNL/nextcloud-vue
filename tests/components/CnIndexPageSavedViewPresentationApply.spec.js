/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Applying a saved view opens it in the view mode it was saved with.
 *
 * @spec openspec/changes/index-page-saved-view-presentation/specs/index-page/spec.md
 */
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => path }))
jest.mock('@nextcloud/auth', () => ({ getCurrentUser: jest.fn(() => ({ uid: 'alice' })) }))

const { mount } = require('@vue/test-utils')
const axios = require('@nextcloud/axios').default
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

// Saved views as OpenRegister's views API answers them, each with its presentation.
const VIEWS = {
	'as-cards': { id: 11, name: 'As cards', query: { filters: {} }, presentation: { viewType: 'cards' } },
	legacy: { id: 12, name: 'Legacy', query: { filters: {} } },
	'as-tree': { id: 13, name: 'As tree', query: { filters: {} }, presentation: { viewType: 'tree' } },
}

describe('CnIndexPage applies a saved view\'s presentation', () => {
	const flush = () => new Promise((resolve) => setTimeout(resolve))
	const mountPage = () => mount(CnIndexPage, {
		propsData: { title: 'Cases', register: 'dossiq', schema: { slug: 'case', properties: {} }, objects: [], allowSavedViews: true, viewModes: ['table', 'cards'] },
		stubs: { CnDataTable: true, CnCardGrid: true, CnPagination: true, CnPageHeader: true, CnIcon: true },
		mocks: { $route: { name: 'Cases', params: {}, query: {} }, $router: { push: jest.fn(), replace: jest.fn().mockReturnValue(Promise.resolve()) } },
	})
	const view = (w, slug) => VIEWS[slug]

	beforeEach(() => {
		jest.clearAllMocks()
		axios.get.mockResolvedValue({ data: { results: [], total: 0 } })
	})

	it('opens a view saved as cards in the cards mode', async () => {
		const w = mountPage()
		await flush()
		expect(w.vm.currentViewMode).toBe('table')
		w.vm.onApplySavedView(view(w, 'as-cards'))
		await w.vm.$nextTick()
		expect(w.vm.currentViewMode).toBe('cards')
	})

	it('keeps the reader\'s mode for a view without a presentation', async () => {
		const w = mountPage()
		await flush()
		w.vm.onViewModeChange('cards')
		w.vm.onApplySavedView(view(w, 'legacy'))
		await w.vm.$nextTick()
		expect(w.vm.currentViewMode).toBe('cards')
	})

	it('keeps the reader\'s mode when the page does not offer the saved one', async () => {
		const w = mountPage()
		await flush()
		w.vm.onApplySavedView(view(w, 'as-tree'))
		await w.vm.$nextTick()
		expect(w.vm.currentViewMode).toBe('table')
	})

	it('lets the reader switch after the view is applied', async () => {
		const w = mountPage()
		await flush()
		w.vm.onApplySavedView(view(w, 'as-cards'))
		w.vm.onViewModeChange('table')
		await w.vm.$nextTick()
		expect(w.vm.currentViewMode).toBe('table')
	})
})
