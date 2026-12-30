/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnDashboardPage waits in shape (widget-placeholder-shape task 7): each
 * wrapper gets the widget's resolved placeholder and `loading` until its
 * renderer reports `loaded`; a renderer that reports nothing does not wait;
 * an error ends the wait; one status line announces the page, once each way,
 * at most one change per 2 seconds.
 *
 * @spec openspec/changes/archive/2026-12-05-widget-placeholder-shape/specs/dashboard-page/spec.md
 */
jest.mock('gridstack', () => ({ GridStack: { init: jest.fn() } }), { virtual: true })
jest.mock('gridstack/dist/gridstack.min.css', () => ({}), { virtual: true })

import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnDashboardPage from '../../src/components/CnDashboardPage/CnDashboardPage.vue'
import { registerDashboardWidget } from '../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js'

const stubs = {
	CnDashboardGrid: { template: '<div><div v-for="it in layout" :key="it.id" :data-wid="it.widgetId"><slot name="widget" :item="it" /></div></div>', props: ['layout', 'editable', 'columns', 'cellHeight', 'margin'] },
	CnWidgetWrapper: { props: ['widgetId', 'loading', 'placeholder'], template: '<div class="ww" :data-id="widgetId" :data-loading="String(loading)" :data-shape="placeholder && placeholder.shape" :data-count="placeholder && placeholder.count"><slot /></div>' },
	NcButton: { template: '<button><slot /></button>' },
	NcEmptyContent: { template: '<div />' },
	NcLoadingIcon: { template: '<div />' },
}

// A renderer that fetches: it reports `loaded` when the test says so.
const loaders = []
const Loader = {
	name: 'Loader',
	props: ['content'],
	emits: ['loaded'],
	mounted() {
		loaders.push(this)
	},
	methods: {
		finish() {
			this.$emit('loaded')
		},
	},
	template: '<div class="loader" />',
}
const Plain = { name: 'Plain', props: ['content'], template: '<div class="plain" />' }

registerDashboardWidget('pt-counter', { renderer: Loader, placeholder: 'counter' })
registerDashboardWidget('pt-rows', { renderer: Loader, placeholder: { shape: 'rows', count: 5 } })
registerDashboardWidget('pt-plain', { renderer: Plain, placeholder: 'block' })

/**
 * Mount a page with the given widget definitions, one per row.
 *
 * @param {Array<object>} widgets The widget definitions.
 * @return {object} The wrapper.
 */
function mountPage(widgets) {
	return mount(CnDashboardPage, {
		propsData: {
			widgets,
			layout: widgets.map((d, i) => ({ id: String(i), widgetId: d.id, gridX: 0, gridY: i * 4, gridWidth: 6, gridHeight: 4 })),
		},
		global: { stubs },
	})
}

/**
 * The wrapper of one widget.
 *
 * @param {object} w The page wrapper.
 * @param {string} id The widget id.
 * @return {object} The wrapper element.
 */
function cell(w, id) {
	return w.findAll('.ww').find((el) => el.attributes('data-id') === id)
}

/**
 * The status line's text.
 *
 * @param {object} w The page wrapper.
 * @return {string}
 */
function status(w) {
	return w.find('[data-testid="cn-dashboard-page-load-status"]').text()
}

describe('CnDashboardPage waits in each widget\'s shape', () => {
	beforeEach(() => {
		loaders.length = 0
		jest.useFakeTimers()
	})
	afterEach(() => {
		jest.useRealTimers()
	})

	it('passes each widget its declared shape and holds loading until loaded', async () => {
		const w = mountPage([
			{ id: 'kpi', type: 'pt-counter', title: 'Open' },
			{ id: 'list', type: 'pt-rows', title: 'Cases' },
		])
		await nextTick()
		expect(cell(w, 'kpi').attributes('data-shape')).toBe('counter')
		expect(cell(w, 'list').attributes('data-shape')).toBe('rows')
		expect(cell(w, 'list').attributes('data-count')).toBe('5')
		expect(cell(w, 'kpi').attributes('data-loading')).toBe('true')
		expect(cell(w, 'list').attributes('data-loading')).toBe('true')

		loaders[0].finish()
		await nextTick()
		expect(cell(w, 'kpi').attributes('data-loading')).toBe('false')
		expect(cell(w, 'list').attributes('data-loading')).toBe('true')
	})

	it('lets a manifest placeholder win over the registry', async () => {
		const w = mountPage([{ id: 'kpi', type: 'pt-counter', title: 'Open', placeholder: 'lines' }])
		await nextTick()
		expect(cell(w, 'kpi').attributes('data-shape')).toBe('lines')
	})

	it('does not hold a renderer that reports no load', async () => {
		const w = mountPage([{ id: 'p', type: 'pt-plain', title: 'Plain' }])
		await nextTick()
		expect(cell(w, 'p').attributes('data-loading')).toBe('false')
		expect(status(w)).toBe('')
	})

	it('ends the wait when the first load fails (the renderer reports loaded on error)', async () => {
		const w = mountPage([{ id: 'list', type: 'pt-rows', title: 'Cases' }])
		await nextTick()
		loaders[0].finish()
		await nextTick()
		expect(cell(w, 'list').attributes('data-loading')).toBe('false')
		// A second report (a refresh) changes nothing.
		loaders[0].finish()
		await nextTick()
		expect(cell(w, 'list').attributes('data-loading')).toBe('false')
	})

	it('announces once while loading and once when done, at most one change per 2 seconds', async () => {
		const w = mountPage([
			{ id: 'a', type: 'pt-rows', title: 'A' },
			{ id: 'b', type: 'pt-rows', title: 'B' },
		])
		await nextTick()
		expect(w.findAll('[role="status"]')).toHaveLength(1)
		expect(status(w)).toBe('Widgets are loading')

		loaders[0].finish()
		await nextTick()
		loaders[1].finish()
		await nextTick()
		// Not yet: the line changed less than 2 seconds ago.
		expect(status(w)).toBe('Widgets are loading')

		jest.advanceTimersByTime(2000)
		await nextTick()
		expect(status(w)).toBe('All widgets loaded')

		jest.advanceTimersByTime(1999)
		await nextTick()
		expect(status(w)).toBe('All widgets loaded')
		jest.advanceTimersByTime(1)
		await nextTick()
		expect(status(w)).toBe('')

		jest.advanceTimersByTime(10000)
		await nextTick()
		expect(status(w)).toBe('')
	})
})
