/**
 * SPDX-FileCopyrightText: 2024 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * CnWidgetGrid and widgets a `tabs` widget hosts (`hostedBy`, set by
 * manifest-migrate): a hosted entry gets no cell of its own, and the tabs
 * widget receives the slot's entries as the defs its tabs resolve.
 */

import { shallowMount } from '@vue/test-utils'
import CnWidgetGrid from '../../src/components/CnWidgetGrid/CnWidgetGrid.vue'

jest.mock('../../src/components/CnWidgetGrid/builtInWidgets.js', () => ({
	BUILT_IN_WIDGETS: {
		'object-table': { template: '<div class="widget-table" />', name: 'CnWidgetObjectTable' },
		tabs: { template: '<div class="widget-tabs" />', name: 'CnTabsWidget' },
	},
}))

function widgets() {
	return [
		{ id: 'receivables-tabs', widgetKey: 'tabs', slot: 'body', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 6, props: { content: { tabs: [{ widgetId: 'open-invoices' }, { widgetId: 'reminder-runs' }] } } },
		{ id: 'open-invoices', widgetKey: 'object-table', slot: 'body', gridX: 0, gridY: 6, gridWidth: 12, gridHeight: 4, hostedBy: 'receivables-tabs', visibleWhen: { field: 'open', equals: true }, props: { title: 'Open balance', register: 'r', schema: 'invoice' } },
		{ id: 'reminder-runs', widgetKey: 'object-table', slot: 'body', gridX: 0, gridY: 10, gridWidth: 12, gridHeight: 4, hostedBy: 'receivables-tabs', props: { schema: 'reminder' } },
		{ id: 'payment-requests', widgetKey: 'object-table', slot: 'body', gridX: 0, gridY: 14, gridWidth: 6, gridHeight: 4, props: { schema: 'payment-request' } },
	]
}

function mount(list) {
	return shallowMount(CnWidgetGrid, { propsData: { slotName: 'body', widgets: list } })
}

describe('CnWidgetGrid — widgets a tabs widget hosts', () => {
	it('draws a hosted widget once, inside its tab, and not as a cell of its own', () => {
		const wrapper = mount(widgets())
		expect(wrapper.vm.resolvedWidgets.map((w) => w.id)).toEqual(['receivables-tabs', 'payment-requests'])
		expect(wrapper.findAll('.cn-grid__item')).toHaveLength(2)
	})

	it('hands the tabs widget every entry of the slot as a def its tabs resolve', () => {
		const wrapper = mount(widgets())
		const tabs = wrapper.vm.resolvedWidgets.find((w) => w.id === 'receivables-tabs')
		const defs = tabs.props.availableWidgets
		expect(defs.map((d) => d.id)).toEqual(['receivables-tabs', 'open-invoices', 'reminder-runs', 'payment-requests'])
		const openInvoices = defs.find((d) => d.id === 'open-invoices')
		expect(openInvoices).toEqual({ id: 'open-invoices', type: 'object-table', title: 'Open balance', register: 'r', schema: 'invoice', visibleWhen: { field: 'open', equals: true } })
		expect(openInvoices.hostedBy).toBeUndefined()
		expect(openInvoices.gridX).toBeUndefined()
	})

	it('gives a widget that is not a tabs widget no availableWidgets', () => {
		const wrapper = mount(widgets())
		const table = wrapper.vm.resolvedWidgets.find((w) => w.id === 'payment-requests')
		expect(table.props.availableWidgets).toBeUndefined()
	})

	it('draws every entry when none is hosted, as before', () => {
		const list = widgets().map(({ hostedBy, ...rest }) => rest)
		const wrapper = mount(list)
		expect(wrapper.vm.resolvedWidgets).toHaveLength(4)
	})

	it('writes edited geometry back to the right entry when a hosted entry sits between cells', () => {
		const list = widgets()
		const wrapper = mount(list)
		wrapper.vm.handleGridChange([{ id: 'payment-requests', x: 6, y: 2, w: 6, h: 3 }])
		expect(list[3].gridX).toBe(6)
		expect(list[3].gridHeight).toBe(3)
		expect(list[1].gridX).toBe(0)
		expect(list[1].gridHeight).toBe(4)
	})
})
