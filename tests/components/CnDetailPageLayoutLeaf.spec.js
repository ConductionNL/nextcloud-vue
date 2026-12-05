/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A detail page asks its layout leaf (runtime-detail-layout): no request
 * without a leaf, one read once the record is there, the answer replaces the
 * header fields, tabs and widgets part by part, a failing read or no item
 * keeps the manifest, and the whole answer is handed on.
 *
 * @spec openspec/changes/runtime-detail-layout/specs/detail-page/spec.md#requirement-a-detail-page-asks-its-layout-leaf-and-merges-the-answer
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(() => Promise.resolve({ data: {} })), post: jest.fn(() => Promise.resolve({ data: {} })) } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (p) => `/index.php${p}`, generateOcsUrl: (p) => p }))

import { flushPromises, mount } from '@vue/test-utils'
import CnDetailPage from '../../src/components/CnDetailPage/CnDetailPage.vue'

const LEAF_URL = '/apps/openregister/api/objects/zaken/zaak/case-1/integrations/buildiq-page-layout'

const TABS = [
	{ id: 'data', label: 'Data', component: 'data' },
	{ id: 'files', label: 'Files', component: 'files' },
	{ id: 'notes', label: 'Notes', component: 'notes' },
]

/**
 * Answer every fetch with `body` (or a status without one).
 *
 * @param {object|null} body The JSON body, or null for a 404.
 * @return {jest.Mock} The fetch mock.
 */
function answer(body) {
	const mock = jest.fn(() => Promise.resolve(body === null
		? { ok: false, status: 404, json: () => Promise.resolve({}) }
		: { ok: true, status: 200, json: () => Promise.resolve(body) }))
	global.fetch = mock
	return mock
}

/**
 * Mount a detail page over a record held by the consumer.
 *
 * @param {object} [extra] More props.
 * @param {object} [sidebarState] An injected sidebar state.
 * @return {import('@vue/test-utils').VueWrapper} The page.
 */
function mountPage(extra = {}, sidebarState = null) {
	return mount(CnDetailPage, {
		props: {
			title: 'Bouwvergunning Dorpsstraat 4',
			objectType: 'case',
			objectId: 'case-1',
			register: 'zaken',
			schema: 'zaak',
			objectStore: { objects: { case: { 'case-1': { id: 'case-1', identifier: 'Z-1', status: 'open' } } } },
			headerFields: ['identifier', 'status'],
			sidebarTabs: TABS,
			layoutLeaf: 'buildiq-page-layout',
			...extra,
		},
		slots: { default: '<p class="record-body">Body</p>' },
		global: sidebarState ? { provide: { objectSidebarState: sidebarState } } : {},
	})
}

afterEach(() => {
	delete global.fetch
	jest.restoreAllMocks()
})

describe('CnDetailPage layoutLeaf', () => {
	it('makes no request without a layout leaf', async () => {
		const fetchMock = answer({ items: [] })
		const w = mountPage({ layoutLeaf: '' })
		await flushPromises()
		expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/integrations/'))).toHaveLength(0)
		expect(w.vm.effectiveHeaderFields).toEqual(['identifier', 'status'])
	})

	it('reads the leaf once the record is there, and again for another record', async () => {
		const fetchMock = answer({ items: [] })
		const w = mountPage()
		await flushPromises()
		const leafCalls = () => fetchMock.mock.calls.filter(([url]) => String(url).includes('/integrations/'))
		expect(leafCalls()).toHaveLength(1)
		expect(String(leafCalls()[0][0])).toContain(LEAF_URL)
		await w.setProps({
			objectId: 'case-2',
			objectStore: { objects: { case: { 'case-1': { id: 'case-1' }, 'case-2': { id: 'case-2' } } } },
		})
		await flushPromises()
		expect(leafCalls()).toHaveLength(2)
		expect(String(leafCalls()[1][0])).toContain('/objects/zaken/zaak/case-2/integrations/buildiq-page-layout')
	})

	it('waits for the record before it reads', async () => {
		const fetchMock = answer({ items: [] })
		mountPage({ objectStore: { objects: { case: {} } } })
		await flushPromises()
		expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/integrations/'))).toHaveLength(0)
	})

	it('replaces the header fields and keeps the manifest tabs when the layout names no tabs', async () => {
		answer({ items: [{ header: { fields: ['identifier', 'deadline', 'address'] } }] })
		const w = mountPage()
		await flushPromises()
		expect(w.vm.effectiveHeaderFields).toEqual(['identifier', 'deadline', 'address'])
		expect(w.vm.effectiveSidebarTabs).toEqual(TABS)
		expect(w.vm.effectiveWidgets).toEqual([])
	})

	it('reorders, relabels and narrows the tabs, skipping an undeclared one with a warning', async () => {
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		answer({ items: [{ tabs: [{ id: 'notes', label: 'Notities' }, { id: 'checklist' }, { id: 'data' }] }] })
		const w = mountPage()
		await flushPromises()
		expect(w.vm.effectiveSidebarTabs).toEqual([
			{ id: 'notes', label: 'Notities', component: 'notes' },
			{ id: 'data', label: 'Data', component: 'data' },
		])
		expect(warn.mock.calls.some(([msg]) => String(msg).includes('"checklist"'))).toBe(true)
		expect(w.vm.effectiveHeaderFields).toEqual(['identifier', 'status'])
	})

	it('publishes the layout tabs and the layout on the injected sidebar state', async () => {
		const state = { active: false, open: false, tabs: undefined }
		const layout = { tabs: [{ id: 'files' }], taskList: { panel: { placement: 'side' } } }
		answer({ items: [layout] })
		mountPage({ sidebar: true }, state)
		await flushPromises()
		expect(state.layout).toEqual(layout)
		expect(state.tabs).toEqual([{ id: 'files', label: 'Files', component: 'files' }])
	})

	it('replaces the widgets and derives a grid for them', async () => {
		answer({ items: [{ widgets: [
			{ id: 'facts', type: 'data', gridX: 0, gridY: 0, gridWidth: 8, gridHeight: 3 },
			{ id: 'timeline', type: 'custom' },
		] }] })
		const w = mountPage()
		await flushPromises()
		expect(w.vm.effectiveWidgets.map((widget) => widget.id)).toEqual(['facts', 'timeline'])
		expect(w.vm.hasGridLayout).toBe(true)
		expect(w.vm.effectiveLayout).toEqual([
			{ id: 'layout-0', widgetId: 'facts', gridX: 0, gridY: 0, gridWidth: 8, gridHeight: 3 },
			{ id: 'layout-1', widgetId: 'timeline', gridX: 0, gridY: 3, gridWidth: 12, gridHeight: 4 },
		])
	})

	it('keeps the manifest placement of a widget the manifest placed', async () => {
		answer({ items: [{ widgets: [{ id: 'notes', type: 'custom' }] }] })
		const w = mountPage({
			widgets: [{ id: 'notes', type: 'custom' }, { id: 'files', type: 'custom' }],
			layout: [
				{ id: 7, widgetId: 'files', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 2 },
				{ id: 8, widgetId: 'notes', gridX: 6, gridY: 0, gridWidth: 6, gridHeight: 5 },
			],
		})
		await flushPromises()
		expect(w.vm.effectiveLayout).toEqual([{ id: 8, widgetId: 'notes', gridX: 6, gridY: 0, gridWidth: 6, gridHeight: 5 }])
	})

	it('renders the manifest on a 404, an error or no item, and shows nothing', async () => {
		const offline = () => {
			global.fetch = jest.fn(() => Promise.reject(new Error('offline')))
		}
		for (const setup of [() => answer(null), () => answer({ items: [] }), offline]) {
			setup()
			const w = mountPage()
			await flushPromises()
			expect(w.vm.resolvedLayout).toBeNull()
			expect(w.vm.effectiveHeaderFields).toEqual(['identifier', 'status'])
			expect(w.vm.effectiveSidebarTabs).toEqual(TABS)
			expect(w.emitted('layout-resolved')).toBeUndefined()
			expect(w.find('.record-body').exists()).toBe(true)
			w.unmount()
		}
	})

	it('emits layout-resolved with the whole answer, taskList and uploadFields included', async () => {
		const layout = { taskList: { panel: { placement: 'side', tabs: ['open'], collapsed: false } }, uploadFields: ['documentType'] }
		answer({ items: [layout, { header: { fields: ['ignored'] } }] })
		const w = mountPage()
		await flushPromises()
		expect(w.emitted('layout-resolved')).toEqual([[layout]])
		expect(w.vm.effectiveHeaderFields).toEqual(['identifier', 'status'])
	})
})
