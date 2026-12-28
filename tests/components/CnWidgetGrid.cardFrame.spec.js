/**
 * A catalog card widget (stat, gauge, delta, stats-block) is drawn inside a
 * card frame by the grid, as the typed dashboard form does; other widgets and
 * consumer overrides are not wrapped.
 */

import { shallowMount } from '@vue/test-utils'
import CnWidgetGrid from '../../src/components/CnWidgetGrid/CnWidgetGrid.vue'

import '../../src/components/CnWidgetGrid/registerDashboardWidgets.js'

function mount(widgets, registry = {}) {
	return shallowMount(CnWidgetGrid, {
		propsData: { slotName: 'body', widgets, registry },
	})
}

const entry = (widgetKey, extra = {}) => ({ widgetKey, slot: 'body', gridX: 0, gridY: 0, gridWidth: 4, gridHeight: 2, ...extra })

describe('CnWidgetGrid — card frame', () => {
	it('marks a catalog stat widget as a card', () => {
		const wrapper = mount([entry('stat', { props: { title: 'Open leads' } })])
		expect(wrapper.vm.resolvedWidgets[0].card).toBe(true)
		expect(wrapper.findComponent({ name: 'CnWidgetWrapper' }).exists()).toBe(true)
	})

	it('does not mark a non-card widget as a card', () => {
		const wrapper = mount([entry('object-table')])
		expect(wrapper.vm.resolvedWidgets[0].card).toBe(false)
		expect(wrapper.findComponent({ name: 'CnWidgetWrapper' }).exists()).toBe(false)
	})

	it('does not wrap a consumer override of a card widget', () => {
		const wrapper = mount([entry('stat')], { stat: { name: 'MyStat', template: '<div class="my-stat" />' } })
		expect(wrapper.vm.resolvedWidgets[0].card).toBe(false)
	})

	it('fills an @config token in a widget\'s props from the injected app config', () => {
		const wrapper = shallowMount(CnWidgetGrid, {
			propsData: { slotName: 'body', widgets: [entry('stats-block', { props: { currency: '@config.currency', title: 'Refunds' } })], registry: {} },
			provide: { cnAppConfig: { value: { currency: 'EUR' } } },
		})
		expect(wrapper.vm.resolvedWidgets[0].props.currency).toBe('EUR')
		expect(wrapper.vm.resolvedWidgets[0].props.title).toBe('Refunds')
	})

	it('leaves an @config token as written when no app config is provided', () => {
		const wrapper = mount([entry('stats-block', { props: { currency: '@config.currency' } })])
		expect(wrapper.vm.resolvedWidgets[0].props.currency).toBe('@config.currency')
	})
})
