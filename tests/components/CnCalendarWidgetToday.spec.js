/**
 * A host's `cn-calendar-widget:today` event that names the widget's placement
 * brings the calendar back to today (launchpad#5117, the Vandaag board's
 * "Today" menu action); an event for another placement changes nothing.
 */

import { mount } from '@vue/test-utils'
import CnCalendarWidget from '@/components/CnCalendarWidget/CnCalendarWidget.vue'

function mountAt(placement) {
	const dataSource = { fetchEvents: jest.fn().mockResolvedValue({ events: [], failures: [] }) }
	const wrapper = mount(CnCalendarWidget, { propsData: { content: {}, dataSource, placement } })
	return { wrapper, dataSource }
}

describe('CnCalendarWidget back to today', () => {
	it('returns to today and fetches again on an event naming its placement', async () => {
		const { wrapper, dataSource } = mountAt({ id: 9 })
		wrapper.vm.today = new Date(2020, 0, 1)
		const calls = dataSource.fetchEvents.mock.calls.length
		window.dispatchEvent(new CustomEvent('cn-calendar-widget:today', { detail: { placementId: '9' } }))
		expect(wrapper.vm.today.getFullYear()).toBe(new Date().getFullYear())
		expect(wrapper.vm.today.toDateString()).toBe(new Date().toDateString())
		expect(dataSource.fetchEvents.mock.calls.length).toBe(calls + 1)
		wrapper.unmount()
	})

	it('ignores an event for another placement, and every event without a placement', () => {
		const { wrapper } = mountAt({ id: 9 })
		const { wrapper: bare } = mountAt(null)
		const past = new Date(2020, 0, 1)
		wrapper.vm.today = past
		bare.vm.today = past
		window.dispatchEvent(new CustomEvent('cn-calendar-widget:today', { detail: { placementId: 4 } }))
		expect(wrapper.vm.today).toBe(past)
		window.dispatchEvent(new CustomEvent('cn-calendar-widget:today', { detail: { placementId: 9 } }))
		expect(bare.vm.today).toBe(past)
		wrapper.unmount()
		bare.unmount()
	})

	it('stops listening once unmounted', () => {
		const { wrapper } = mountAt({ id: 9 })
		const vm = wrapper.vm
		const past = new Date(2020, 0, 1)
		wrapper.unmount()
		vm.today = past
		window.dispatchEvent(new CustomEvent('cn-calendar-widget:today', { detail: { placementId: 9 } }))
		expect(vm.today).toBe(past)
	})
})
