/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Tests for the `calendar` view mode on CnIndexPage (index-calendar-view-mode).
 *
 * @spec openspec/specs/index-page/spec.md#requirement-the-index-page-offers-a-calendar-view-mode
 * @spec openspec/specs/index-page/spec.md#requirement-the-calendar-fetches-only-the-visible-month
 */

// `mock`-prefixed so jest.mock()'s hoisted factory can reference the var.
const mockStore = {
	collections: {},
	loading: {},
	pagination: {},
	facets: {},
	errors: {},
	objects: {},
	registerObjectType: jest.fn(),
	unregisterObjectType: jest.fn(),
	fetchCollection: jest.fn().mockResolvedValue([]),
	fetchObject: jest.fn().mockResolvedValue(null),
	fetchSchema: jest.fn().mockResolvedValue({ title: 'Item', properties: {} }),
	getSchema: jest.fn(() => ({ title: 'Item', properties: {} })),
	saveObject: jest.fn().mockResolvedValue({ id: '1' }),
	deleteObject: jest.fn().mockResolvedValue(true),
	getCollection: jest.fn(() => []),
	isLoading: jest.fn(() => false),
	getError: jest.fn(() => null),
	getPagination: jest.fn(() => ({ total: 0, page: 1, pages: 1, limit: 20 })),
	setSearchTerm: jest.fn(),
	getSearchTerm: jest.fn(() => ''),
	getFacets: jest.fn(() => ({})),
	_options: { baseUrl: '/apps/openregister/api/objects' },
}

jest.mock('../../src/store/index.js', () => ({
	__esModule: true,
	useObjectStore: () => mockStore,
	createObjectStore: () => () => mockStore,
}))

const { mount } = require('@vue/test-utils')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default
const { lazyStub } = require('../support/lazyStub.js')
const CnObjectCalendarComponent = require('../../src/components/CnObjectCalendar/CnObjectCalendar.vue').default
const CnWeekGridComponent = require('../../src/components/CnWeekGrid/CnWeekGrid.vue').default

const stubs = {
	CnDataTable: true,
	CnCardGrid: true,
	CnObjectCalendar: lazyStub(CnObjectCalendarComponent),
	CnWeekGrid: lazyStub(CnWeekGridComponent),
	CnPagination: true,
	CnActionsBar: true,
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
}

const ROWS = [
	{ id: 'a', title: 'Kerkstraat 12', inspectionDate: '2026-09-03', inspectionEnd: '2026-09-05' },
	{ id: 'b', title: 'Molenlaan 3', inspectionDate: '2026-09-10', inspectionEnd: '2026-09-10' },
]

const CALENDAR = { dateField: 'inspectionDate', endDateField: 'inspectionEnd', titleField: 'title' }

function mountPage(propsData = {}) {
	return mount(CnIndexPage, {
		propsData: { title: 'Inspections', objects: ROWS, ...propsData },
		stubs,
		mocks: {
			$route: { params: {}, query: {}, name: 'inspections' },
			$router: { push: jest.fn(), replace: jest.fn() },
		},
	})
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
	jest.clearAllMocks()
})

describe('CnIndexPage calendar view mode', () => {
	it('renders CnObjectCalendar with the configured fields and the current rows', () => {
		const wrapper = mountPage({ viewMode: 'calendar', calendar: CALENDAR, viewModes: ['table', 'calendar'] })
		const calendar = wrapper.findComponent({ name: 'CnObjectCalendar' })
		expect(calendar.exists()).toBe(true)
		expect(calendar.props('dateField')).toBe('inspectionDate')
		expect(calendar.props('endDateField')).toBe('inspectionEnd')
		expect(calendar.props('titleField')).toBe('title')
		expect(calendar.props('objects')).toHaveLength(2)
		expect(wrapper.findComponent({ name: 'CnDataTable' }).exists()).toBe(false)
		wrapper.unmount()
	})

	it('hands calendar.groupBy to the calendar', () => {
		const wrapper = mountPage({ viewMode: 'calendar', viewModes: ['table', 'calendar'], calendar: { ...CALENDAR, groupBy: 'title' } })
		expect(wrapper.findComponent({ name: 'CnObjectCalendar' }).props('groupBy')).toBe('title')
		wrapper.unmount()
	})

	it('offers the segment only when viewModes lists calendar and a date field is named', () => {
		expect(mountPage({ viewModes: ['table', 'calendar'], calendar: CALENDAR }).vm.effectiveToggleModes).toContain('calendar')
		expect(mountPage({ viewModes: ['table'], calendar: CALENDAR }).vm.effectiveToggleModes).not.toContain('calendar')
		expect(mountPage({ viewModes: ['table', 'calendar'], calendar: {} }).vm.effectiveToggleModes).not.toContain('calendar')
	})

	it('opens the record on an entry click, as a row click does', async () => {
		const wrapper = mountPage({ viewMode: 'calendar', calendar: CALENDAR, selectable: false })
		wrapper.findComponent({ name: 'CnObjectCalendar' }).vm.$emit('object-click', ROWS[0])
		await tick()
		expect(wrapper.emitted('row-click')).toBeTruthy()
		wrapper.unmount()
	})

	it('a page that does not opt in is unchanged', () => {
		const wrapper = mountPage({})
		expect(wrapper.vm.currentViewMode).not.toBe('calendar')
		expect(wrapper.findComponent({ name: 'CnObjectCalendar' }).exists()).toBe(false)
		wrapper.unmount()
	})

	it('"+N" on a day switches to the table filtered to that day', async () => {
		const wrapper = mountPage({ viewMode: 'calendar', calendar: CALENDAR })
		wrapper.findComponent({ name: 'CnObjectCalendar' }).vm.$emit('day-select', '2026-09-10')
		await tick()
		expect(wrapper.vm.currentViewMode).toBe('table')
		wrapper.unmount()
	})
})

describe('CnIndexPage calendar month range', () => {
	function lastParams() {
		const calls = mockStore.fetchCollection.mock.calls
		return calls[calls.length - 1][1] || {}
	}

	async function mountSelfFetch() {
		const wrapper = mount(CnIndexPage, {
			propsData: { title: 'Inspections', register: 'inspect', schema: 'inspection', viewModes: ['table', 'calendar'], calendar: CALENDAR },
			stubs,
			mocks: { $route: { params: {}, query: {} }, $router: { push: jest.fn(), replace: jest.fn() } },
		})
		await tick()
		return wrapper
	}

	it('adds the month window to the request and moves it with the month', async () => {
		const wrapper = await mountSelfFetch()
		wrapper.vm.onViewModeChange('calendar')
		await tick()
		wrapper.vm.onCalendarRange({ rangeStart: '2026-08-30', rangeEnd: '2026-10-03' })
		await tick()
		expect(lastParams()['inspectionDate[lte]']).toBe('2026-10-03')
		expect(lastParams()['inspectionEnd[gte]']).toBe('2026-08-30')
		wrapper.vm.onCalendarRange({ rangeStart: '2026-09-27', rangeEnd: '2026-10-31' })
		await tick()
		expect(lastParams()['inspectionDate[lte]']).toBe('2026-10-31')
		expect(lastParams()['inspectionEnd[gte]']).toBe('2026-09-27')
		wrapper.unmount()
	})

	it('uses a start/end window on the date field alone when there is no end field', async () => {
		const wrapper = mount(CnIndexPage, {
			propsData: { title: 'Inspections', register: 'inspect', schema: 'inspection', viewMode: 'calendar', viewModes: ['table', 'calendar'], calendar: { dateField: 'inspectionDate' } },
			stubs,
			mocks: { $route: { params: {}, query: {} }, $router: { push: jest.fn(), replace: jest.fn() } },
		})
		await tick()
		wrapper.vm.onCalendarRange({ rangeStart: '2026-09-01', rangeEnd: '2026-09-30' })
		await tick()
		expect(lastParams()['inspectionDate[gte]']).toBe('2026-09-01')
		expect(lastParams()['inspectionDate[lte]']).toBe('2026-09-30')
		wrapper.unmount()
	})

	it('asks an endpoint source for the visible range as start and end, again on each move', async () => {
		const wrapper = mount(CnIndexPage, {
			propsData: { title: 'Inspections', register: 'inspect', schema: 'inspection', collectionUrl: '/apps/inspect/api/agenda', viewMode: 'calendar', viewModes: ['table', 'calendar'], calendar: CALENDAR },
			stubs,
			mocks: { $route: { params: {}, query: {} }, $router: { push: jest.fn(), replace: jest.fn() } },
		})
		await tick()
		wrapper.vm.onCalendarRange({ rangeStart: '2026-08-30', rangeEnd: '2026-10-03' })
		await tick()
		expect(lastParams().start).toBe('2026-08-30')
		expect(lastParams().end).toBe('2026-10-03')
		expect(lastParams()['inspectionDate[lte]']).toBeUndefined()
		wrapper.vm.onCalendarRange({ rangeStart: '2026-09-27', rangeEnd: '2026-10-31' })
		await tick()
		expect(lastParams().start).toBe('2026-09-27')
		expect(lastParams().end).toBe('2026-10-31')
		wrapper.unmount()
	})

	it('removes the range when leaving calendar mode', async () => {
		const wrapper = await mountSelfFetch()
		wrapper.vm.onViewModeChange('calendar')
		await tick()
		wrapper.vm.onCalendarRange({ rangeStart: '2026-08-30', rangeEnd: '2026-10-03' })
		await tick()
		expect(lastParams()['inspectionDate[lte]']).toBeDefined()
		wrapper.vm.onViewModeChange('table')
		await tick()
		await tick()
		expect(lastParams()['inspectionDate[lte]']).toBeUndefined()
		expect(lastParams()['inspectionEnd[gte]']).toBeUndefined()
		wrapper.unmount()
	})
})

describe('CnIndexPage calendar week view', () => {
	function lastParams() {
		const calls = mockStore.fetchCollection.mock.calls
		return calls[calls.length - 1][1] || {}
	}

	const WEEK = { dateField: 'start', view: 'week', dayStart: 8, dayEnd: 12, availabilityField: 'free' }

	it('draws a week grid with the loaded rows and their availability blocks', () => {
		const rows = [
			{ id: 'a', title: 'Intake', start: '2026-10-12T09:15:00' },
			{ id: 'b', title: 'Open slot', start: '2026-10-13T10:00:00', free: true },
		]
		const wrapper = mountPage({ objects: rows, viewMode: 'calendar', viewModes: ['table', 'calendar'], calendar: { ...WEEK, titleField: 'title' } })
		const grid = wrapper.findComponent({ name: 'CnWeekGrid' })
		expect(grid.exists()).toBe(true)
		expect(wrapper.findComponent({ name: 'CnObjectCalendar' }).exists()).toBe(false)
		expect(grid.props('rows')).toHaveLength(4)
		expect(grid.props('items').map((item) => [item.date, item.row, !!item.pill])).toEqual([
			['2026-10-12', '9', false],
			['2026-10-13', '10', true],
		])
		grid.vm.$emit('week-change', new Date(2026, 9, 19))
		expect(wrapper.vm.calendarRange).toEqual({ rangeStart: '2026-10-19', rangeEnd: '2026-10-23' })
		wrapper.unmount()
	})

	it('hands the clicked record, not the grid entry, to the row click', () => {
		const rows = [{ id: 'a', title: 'Intake', start: '2026-10-12T09:15:00' }]
		const wrapper = mountPage({ objects: rows, selectable: false, viewMode: 'calendar', viewModes: ['table', 'calendar'], calendar: WEEK })
		const grid = wrapper.findComponent({ name: 'CnWeekGrid' })
		const entry = grid.props('items')[0]
		grid.vm.$emit('item-click', entry, new MouseEvent('click'))
		expect(wrapper.emitted('row-click')[0][0]).toEqual(rows[0])
		wrapper.unmount()
	})

	it('asks an endpoint source for the week as start and end, again when the week moves', async () => {
		const wrapper = mount(CnIndexPage, {
			propsData: { title: 'Bookings', register: 'book', schema: 'booking', collectionUrl: '/apps/book/api/agenda', viewMode: 'calendar', viewModes: ['table', 'calendar'], calendar: WEEK },
			stubs,
			mocks: { $route: { params: {}, query: {} }, $router: { push: jest.fn(), replace: jest.fn() } },
		})
		await tick()
		wrapper.vm.onCalendarWeek(new Date(2026, 9, 12))
		await tick()
		expect(lastParams().start).toBe('2026-10-12')
		expect(lastParams().end).toBe('2026-10-16')
		wrapper.vm.onCalendarWeek(new Date(2026, 9, 19))
		await tick()
		expect(lastParams().start).toBe('2026-10-19')
		wrapper.unmount()
	})

	it('reads an object source up to the end of the last day of the week', async () => {
		const wrapper = mount(CnIndexPage, {
			propsData: { title: 'Bookings', register: 'book', schema: 'booking', viewMode: 'calendar', viewModes: ['table', 'calendar'], calendar: WEEK },
			stubs,
			mocks: { $route: { params: {}, query: {} }, $router: { push: jest.fn(), replace: jest.fn() } },
		})
		await tick()
		wrapper.vm.onCalendarWeek(new Date(2026, 9, 12))
		await tick()
		expect(lastParams()['start[gte]']).toBe('2026-10-12')
		expect(lastParams()['start[lte]']).toBe('2026-10-16T23:59:59')
		wrapper.unmount()
	})
})
