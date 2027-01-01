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
	'by-stage': { id: 15, name: 'By stage', query: { filters: {} }, presentation: { viewType: 'kanban', kanban: { groupByField: 'stage', cardFields: ['title'] } } },
	'photo-wall': { id: 16, name: 'Photo wall', query: { filters: {} }, presentation: { viewType: 'gallery', gallery: { coverField: 'photo', titleField: 'name', cardFields: ['city'], cardSize: 'large' } } },
	'by-deadline': { id: 14, name: 'By deadline', query: { filters: {} }, presentation: { viewType: 'calendar', calendar: { dateField: 'deadline', endDateField: 'closedAt' } } },
}

describe('CnIndexPage applies a saved view\'s presentation', () => {
	const flush = () => new Promise((resolve) => setTimeout(resolve))
	const mountPage = (props = {}) => mount(CnIndexPage, {
		propsData: { title: 'Cases', register: 'dossiq', schema: { slug: 'case', properties: {} }, objects: [], allowSavedViews: true, viewModes: ['table', 'cards'], ...props },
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

	it('opens a calendar view on the date property the view was saved with', async () => {
		const w = mountPage({ viewModes: ['table', 'calendar'], calendar: { dateField: 'startDate', titleField: 'title' } })
		await flush()
		w.vm.onApplySavedView(view(w, 'by-deadline'))
		await w.vm.$nextTick()
		expect(w.vm.currentViewMode).toBe('calendar')
		expect(w.vm.viewCalendar).toEqual({ dateField: 'deadline', endDateField: 'closedAt', titleField: 'title' })
	})

	it('offers the calendar for a saved calendar view on a page without calendar config', async () => {
		const w = mountPage({ viewModes: ['table', 'calendar'] })
		await flush()
		expect(w.vm.routeViewModes).not.toContain('calendar')
		w.vm.onApplySavedView(view(w, 'by-deadline'))
		await w.vm.$nextTick()
		expect(w.vm.currentViewMode).toBe('calendar')
	})

	it('falls back to the page calendar once a view without a presentation is applied', async () => {
		const w = mountPage({ viewModes: ['table', 'calendar'], calendar: { dateField: 'startDate' } })
		await flush()
		w.vm.onApplySavedView(view(w, 'by-deadline'))
		w.vm.onApplySavedView(view(w, 'legacy'))
		await w.vm.$nextTick()
		expect(w.vm.viewCalendar).toEqual({ dateField: 'startDate' })
	})

	it('opens a kanban view as the board on the property the view groups by', async () => {
		const w = mountPage({ viewModes: ['table', 'board'], board: { statusField: 'status', swimlaneField: 'assignee' } })
		await flush()
		w.vm.onApplySavedView(view(w, 'by-stage'))
		await w.vm.$nextTick()
		expect(w.vm.currentViewMode).toBe('board')
		expect(w.vm.viewBoard).toEqual({ statusField: 'stage', swimlaneField: 'assignee', cardFields: ['title'] })
	})

	it('opens a gallery view with the cover, title, fields and size it was saved with', async () => {
		const w = mountPage({ viewModes: ['table', 'gallery'], gallery: { coverField: 'image', titleField: 'title', cardSize: 'small' } })
		await flush()
		w.vm.onApplySavedView(view(w, 'photo-wall'))
		await w.vm.$nextTick()
		expect(w.vm.currentViewMode).toBe('gallery')
		expect(w.vm.viewGallery).toEqual({ coverField: 'photo', titleField: 'name', cardFields: ['city'], cardSize: 'large' })
		expect(w.vm.galleryCardSize).toBe('large')
		expect(w.vm.galleryFields).toEqual(['city'])
	})

	it('offers the gallery for a saved gallery view on a page without gallery config', async () => {
		const w = mountPage({ viewModes: ['table', 'gallery'] })
		await flush()
		expect(w.vm.viewGallery).toBeNull()
		expect(w.vm.routeViewModes).not.toContain('gallery')
		w.vm.onApplySavedView(view(w, 'photo-wall'))
		await w.vm.$nextTick()
		expect(w.vm.currentViewMode).toBe('gallery')
	})

	it('falls back to the page gallery once a view without a presentation is applied', async () => {
		const w = mountPage({ viewModes: ['table', 'gallery'], gallery: { coverField: 'image' } })
		await flush()
		w.vm.onApplySavedView(view(w, 'photo-wall'))
		w.vm.onApplySavedView(view(w, 'legacy'))
		await w.vm.$nextTick()
		expect(w.vm.viewGallery).toEqual({ coverField: 'image' })
	})

	it('leaves a calendar the page does not offer when the view is left', async () => {
		const w = mountPage({ viewModes: ['table', 'calendar'] })
		await flush()
		w.vm.onApplySavedView(view(w, 'by-deadline'))
		await w.vm.$nextTick()
		expect(w.vm.currentViewMode).toBe('calendar')
		w.vm.leaveSavedView()
		await w.vm.$nextTick()
		expect(w.vm.currentViewMode).toBe('table')
	})

	it('leaves a gallery the page does not offer when the filters are cleared', async () => {
		const w = mountPage({ viewModes: ['cards', 'gallery'], viewMode: 'cards' })
		await flush()
		w.vm.onApplySavedView(view(w, 'photo-wall'))
		await w.vm.$nextTick()
		expect(w.vm.currentViewMode).toBe('gallery')
		w.vm.onClearFilters()
		await w.vm.$nextTick()
		expect(w.vm.currentViewMode).toBe('cards')
	})

	it('leaves a board the page does not offer when a legacy view replaces it', async () => {
		const w = mountPage({ viewModes: ['table', 'board'] })
		await flush()
		w.vm.onApplySavedView(view(w, 'by-stage'))
		await w.vm.$nextTick()
		expect(w.vm.currentViewMode).toBe('board')
		w.vm.onApplySavedView(view(w, 'legacy'))
		await w.vm.$nextTick()
		expect(w.vm.currentViewMode).toBe('table')
	})

	it('keeps a calendar the page itself offers when the view is left', async () => {
		const w = mountPage({ viewModes: ['table', 'calendar'], calendar: { dateField: 'startDate' } })
		await flush()
		w.vm.onApplySavedView(view(w, 'by-deadline'))
		w.vm.leaveSavedView()
		await w.vm.$nextTick()
		expect(w.vm.currentViewMode).toBe('calendar')
	})
})
