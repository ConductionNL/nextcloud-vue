/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * While the app navigation slides open or closed, the grid's container gets a
 * little wider or narrower on every frame. Each width made the grid re-measure
 * every size-to-content cell and re-match the row heights, a forced layout per
 * frame (dossiq#5285: one 347 ms frame when the navigation closed on the
 * Dashboard). The grid now holds those re-measures until the slide has ended
 * and runs each once.
 *
 * @spec openspec/specs/dashboard-grid/spec.md#requirement-the-grid-waits-for-the-navigation-to-finish-sliding
 */
import { mount } from '@vue/test-utils'
import CnDashboardGrid, { isNavigationSlide } from '../../src/components/CnDashboardGrid/CnDashboardGrid.vue'

const fit = { id: 'k', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 3, sizeToContent: true }

/**
 * A transition event as the browser sends it.
 *
 * @param {string} type transitionrun, transitionend or transitioncancel.
 * @param {string} propertyName The property that transitions.
 * @return {Event} The event.
 */
function transition(type, propertyName) {
	const event = new Event(type, { bubbles: true })
	Object.defineProperty(event, 'propertyName', { value: propertyName })
	return event
}

/**
 * The app navigation element, in the document.
 *
 * @return {HTMLElement} It.
 */
function navigation() {
	const nav = document.createElement('div')
	nav.className = 'app-navigation'
	nav.appendChild(document.createElement('button'))
	document.body.appendChild(nav)
	return nav
}

afterEach(() => {
	document.body.innerHTML = ''
	jest.useRealTimers()
})

describe('isNavigationSlide', () => {
	it('is the app navigation moving by its margin', () => {
		const nav = navigation()
		const event = transition('transitionrun', 'margin-left')
		nav.dispatchEvent(event)
		expect(isNavigationSlide(event)).toBe(true)
	})

	it('is not a button inside the navigation, nor a colour', () => {
		const nav = navigation()
		const button = transition('transitionrun', 'transform')
		nav.firstChild.dispatchEvent(button)
		const colour = transition('transitionrun', 'background-color')
		nav.dispatchEvent(colour)
		expect(isNavigationSlide(button)).toBe(false)
		expect(isNavigationSlide(colour)).toBe(false)
	})
})

describe('CnDashboardGrid while the navigation slides', () => {
	it('resizes once when the slide has ended, not on every frame of it', () => {
		const wrapper = mount(CnDashboardGrid, { propsData: { layout: [fit] }, attachTo: document.body })
		const grid = wrapper.vm.grid
		const resize = jest.fn()
		grid.onResize = resize
		wrapper.vm.keepOrderOnResize()
		const nav = navigation()

		nav.dispatchEvent(transition('transitionrun', 'margin-left'))
		grid.onResize()
		grid.onResize()
		grid.onResize()
		expect(resize).not.toHaveBeenCalled()

		nav.dispatchEvent(transition('transitionend', 'margin-left'))
		expect(resize).toHaveBeenCalledTimes(1)

		grid.onResize()
		expect(resize).toHaveBeenCalledTimes(2)
		wrapper.unmount()
	})

	it('measures the cells that changed during the slide once, after it', () => {
		const wrapper = mount(CnDashboardGrid, { propsData: { layout: [fit] }, attachTo: document.body })
		const measure = jest.spyOn(wrapper.vm, 'resizeCellsMeasuredFirst').mockImplementation(() => {})
		const nav = navigation()
		nav.dispatchEvent(transition('transitionrun', 'margin-left'))
		const cell = document.createElement('div')
		wrapper.vm.heldCells = new Set([cell])

		nav.dispatchEvent(transition('transitioncancel', 'margin-left'))
		expect(measure).toHaveBeenCalledTimes(1)
		expect([...measure.mock.calls[0][0]]).toEqual([cell])
		expect(wrapper.vm.heldCells).toBeNull()
		wrapper.unmount()
	})

	it('lets go after a second when the slide never reports its end', () => {
		jest.useFakeTimers()
		const wrapper = mount(CnDashboardGrid, { propsData: { layout: [fit] }, attachTo: document.body })
		const grid = wrapper.vm.grid
		const resize = jest.fn()
		grid.onResize = resize
		wrapper.vm.keepOrderOnResize()
		navigation().dispatchEvent(transition('transitionrun', 'margin-left'))
		grid.onResize()
		expect(resize).not.toHaveBeenCalled()

		jest.advanceTimersByTime(1000)
		expect(resize).toHaveBeenCalledTimes(1)
		expect(wrapper.vm.navSliding).toBe(false)
		wrapper.unmount()
	})

	it('stops listening when it is gone', () => {
		const wrapper = mount(CnDashboardGrid, { propsData: { layout: [fit] }, attachTo: document.body })
		const removed = jest.spyOn(document, 'removeEventListener')
		wrapper.unmount()
		expect(removed).toHaveBeenCalledWith('transitionrun', expect.any(Function), true)
		expect(removed).toHaveBeenCalledWith('transitionend', expect.any(Function), true)
		removed.mockRestore()
	})
})
