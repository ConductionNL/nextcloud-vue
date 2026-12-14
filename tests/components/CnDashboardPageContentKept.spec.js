/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * widget-content-kept-between-renders: in the board look without widget
 * actions a list widget gets its content with `allowCreate: false`; that copy
 * is kept per content object, so a page render does not hand the widget a
 * new `content` prop (and re-render it) when nothing in it changed.
 *
 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-widget-keeps-its-content-object-between-renders
 */
jest.mock('gridstack', () => ({ GridStack: { init: jest.fn() } }), { virtual: true })
jest.mock('gridstack/dist/gridstack.min.css', () => ({}), { virtual: true })

import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnDashboardPage from '../../src/components/CnDashboardPage/CnDashboardPage.vue'

const renders = {}

const Probe = {
	name: 'table',
	props: ['content', 'widgetId'],
	render() {
		renders[this.widgetId] = (renders[this.widgetId] || 0) + 1
		return null
	},
}

const stubs = {
	CnDashboardGrid: { template: '<div><div v-for="it in layout" :key="it.id"><slot name="widget" :item="it" /></div></div>', props: ['layout', 'editable', 'columns', 'cellHeight', 'margin', 'float'] },
	CnWidgetWrapper: { props: ['showActions', 'widgetId'], template: '<div class="ww"><slot /></div>' },
	NcButton: { template: '<button><slot /></button>' },
	NcEmptyContent: { template: '<div />' },
	NcLoadingIcon: { template: '<div />' },
}

function mountPage() {
	const widgets = [
		{ id: 'requests', type: 'table', title: 'Open requests', content: { register: 'r', schema: 's' } },
		{ id: 'cases', type: 'table', title: 'Cases', content: { register: 'r', schema: 'c' } },
	]
	return mount(CnDashboardPage, {
		props: {
			widgets,
			layout: widgets.map((w, i) => ({ id: String(i), widgetId: w.id, gridX: 0, gridY: i * 2, gridWidth: 12, gridHeight: 2 })),
			showWidgetActions: false,
		},
		global: { stubs, provide: { cnRegistry: { table: Probe }, cnLook: 'board' } },
	})
}

beforeEach(() => {
	for (const key of Object.keys(renders)) {
		delete renders[key]
	}
})

describe('CnDashboardPage keeps a widget content object between renders', () => {
	it('hands a list widget the same content object on every call', () => {
		const w = mountPage()
		const item = { id: '0', widgetId: 'requests' }
		const first = w.vm.registryWidgetBindings(item)
		expect(first.allowCreate).toBe(false)
		expect(w.vm.registryWidgetBindings(item)).toBe(first)
	})

	it('does not re-render a widget whose content did not change when the page re-renders', async () => {
		const w = mountPage()
		await nextTick()
		const before = renders.requests
		expect(before).toBeGreaterThan(0)
		await w.setProps({ title: 'Another title' })
		await nextTick()
		expect(renders.requests).toBe(before)
	})

	it('makes a new copy when a value of the content changed in place', () => {
		const w = mountPage()
		const item = { id: '0', widgetId: 'requests' }
		const first = w.vm.registryWidgetBindings(item)
		w.vm.getWidgetDef('requests').content.schema = 'other'
		const second = w.vm.registryWidgetBindings(item)
		expect(second).not.toBe(first)
		expect(second.schema).toBe('other')
		expect(second.allowCreate).toBe(false)
	})

	it('keeps one listener object per widget, with a loaded listener for a renderer that reports it', () => {
		const w = mountPage()
		const item = { id: '0', widgetId: 'requests' }
		const plain = w.vm.widgetListeners(item)
		expect(Object.keys(plain)).toEqual(['header'])
		expect(w.vm.widgetListeners({ ...item })).toBe(plain)
		const withLoaded = w.vm.widgetListeners(item, true)
		expect(Object.keys(withLoaded).sort()).toEqual(['header', 'loaded'])
		expect(w.vm.widgetListeners({ ...item }, true)).toBe(withLoaded)
		withLoaded.loaded()
		expect(w.vm.widgetLoadedKeys[w.vm.widgetLoadKey(item)]).toBe(true)
	})
})
