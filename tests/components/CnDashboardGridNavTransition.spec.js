/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * While the app navigation opens or closes, its width transition changes the
 * grid's width on every frame. The grid holds GridStack's resize pass and the
 * content observer's re-measure until the transition ends, then runs each once.
 *
 * @spec openspec/specs/dashboard-grid/spec.md#requirement-the-grid-re-measures-once-after-the-app-navigation-opens-or-closes
 */
import { mount } from '@vue/test-utils'
import { toRaw } from 'vue'
import CnDashboardGrid from '../../src/components/CnDashboardGrid/CnDashboardGrid.vue'

const LAYOUT = [
	{ id: 'a', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 2, sizeToContent: true },
	{ id: 'b', gridX: 6, gridY: 0, gridWidth: 6, gridHeight: 2, sizeToContent: true },
]

let observers
let nav
let wrappers

/**
 * Fire a transition event on an element, as the browser would.
 *
 * @param {HTMLElement} target The element whose property transitions.
 * @param {string} type transitionrun, transitionend or transitioncancel.
 * @param {string} propertyName The transitioning CSS property.
 * @return {void}
 */
function transition(target, type, propertyName) {
	const event = new Event(type, { bubbles: true })
	Object.defineProperty(event, 'propertyName', { value: propertyName })
	target.dispatchEvent(event)
}

/**
 * Mount a grid with a GridStack resize pass and a stubbed measure.
 *
 * @return {object} The wrapper, the raw grid, the resize-pass spy and the measure spy.
 */
function setup() {
	const wrapper = mount(CnDashboardGrid, { propsData: { layout: LAYOUT }, attachTo: document.body })
	wrappers.push(wrapper)
	const grid = toRaw(wrapper.vm.grid)
	const resizePass = jest.fn()
	grid.onResize = resizePass
	wrapper.vm.keepOrderOnResize()
	jest.spyOn(wrapper.vm, 'placeClearRows').mockImplementation(() => {})
	jest.spyOn(wrapper.vm, 'placeInRowOrder').mockImplementation(() => {})
	jest.spyOn(wrapper.vm, 'noteFitContentChange').mockImplementation(() => {})
	const measure = jest.spyOn(wrapper.vm, 'resizeCellsMeasuredFirst').mockImplementation(() => {})
	wrapper.vm.observeContentSizes()
	const cell = (id) => wrapper.find(`[gs-id="${id}"]`).element
	return { wrapper, grid, resizePass, measure, a: cell('a'), b: cell('b') }
}

/**
 * Report a content size change of cells, as the content observer would.
 *
 * @param {HTMLElement[]} cells The cells whose content changed size.
 * @return {void}
 */
function contentChanged(cells) {
	const observer = observers[observers.length - 1]
	observer.callback(cells.map((cell) => ({ target: cell.querySelector('.grid-stack-item-content') || cell })))
}

beforeEach(() => {
	jest.useFakeTimers()
	observers = []
	wrappers = []
	global.ResizeObserver = class {
		constructor(callback) {
			this.callback = callback
			observers.push(this)
		}

		observe() {}
		unobserve() {}
		disconnect() {}
	}
	global.requestAnimationFrame = (fn) => fn()
	nav = document.createElement('div')
	nav.className = 'app-navigation'
	nav.innerHTML = '<a class="item">x</a>'
	document.body.appendChild(nav)
})

afterEach(() => {
	wrappers.forEach((w) => w.unmount())
	nav.remove()
	delete global.ResizeObserver
	jest.useRealTimers()
})

describe('CnDashboardGrid: the app navigation transition is waited out', () => {
	it('resizes and measures at once without a navigation transition', () => {
		const { grid, resizePass, measure, a } = setup()
		grid.onResize()
		contentChanged([a])
		expect(resizePass).toHaveBeenCalledTimes(1)
		expect(measure).toHaveBeenCalledTimes(1)
	})

	it('holds both while the navigation closes and runs each once when it ends', () => {
		const { grid, resizePass, measure, a, b } = setup()
		transition(nav, 'transitionrun', 'margin-inline-start')
		transition(nav, 'transitionrun', 'transform')
		for (let frame = 0; frame < 10; frame++) {
			grid.onResize()
			contentChanged(frame % 2 ? [a] : [a, b])
		}
		expect(resizePass).not.toHaveBeenCalled()
		expect(measure).not.toHaveBeenCalled()

		transition(nav, 'transitionend', 'margin-inline-start')
		expect(resizePass).not.toHaveBeenCalled()
		transition(nav, 'transitionend', 'transform')

		expect(resizePass).toHaveBeenCalledTimes(1)
		expect(measure).toHaveBeenCalledTimes(1)
		expect(new Set(measure.mock.calls[0][0])).toEqual(new Set([a, b]))
	})

	it('leaves the reported cells to GridStack when its pass ran at a new width', () => {
		const { grid, resizePass, measure, a } = setup()
		grid.prevWidth = 900
		resizePass.mockImplementation(() => {
			grid.prevWidth = 1200
		})
		transition(nav, 'transitionrun', 'margin-left')
		grid.onResize()
		contentChanged([a])
		transition(nav, 'transitionend', 'margin-left')
		expect(resizePass).toHaveBeenCalledTimes(1)
		expect(measure).not.toHaveBeenCalled()
	})

	it('releases on transitioncancel', () => {
		const { grid, resizePass } = setup()
		transition(nav, 'transitionrun', 'margin-left')
		grid.onResize()
		transition(nav, 'transitioncancel', 'margin-left')
		expect(resizePass).toHaveBeenCalledTimes(1)
	})

	it('releases after the safety timer when the transition never ends', () => {
		const { grid, resizePass, measure, a } = setup()
		transition(nav, 'transitionrun', 'margin-left')
		grid.onResize()
		contentChanged([a])
		jest.advanceTimersByTime(599)
		expect(resizePass).not.toHaveBeenCalled()
		jest.advanceTimersByTime(1)
		expect(resizePass).toHaveBeenCalledTimes(1)
		expect(measure).toHaveBeenCalledTimes(1)
	})

	it('does not resize at the end when nothing was held', () => {
		const { resizePass, measure } = setup()
		transition(nav, 'transitionrun', 'transform')
		transition(nav, 'transitionend', 'transform')
		expect(resizePass).not.toHaveBeenCalled()
		expect(measure).not.toHaveBeenCalled()
	})

	it('ignores a transition inside the navigation and one of another property', () => {
		const { grid, resizePass } = setup()
		transition(nav.querySelector('.item'), 'transitionrun', 'margin-left')
		transition(nav, 'transitionrun', 'background-color')
		grid.onResize()
		expect(resizePass).toHaveBeenCalledTimes(1)
	})

	it('stops listening once unmounted', () => {
		const { wrapper, resizePass, grid } = setup()
		wrapper.unmount()
		wrappers = []
		transition(nav, 'transitionrun', 'transform')
		grid.onResize()
		expect(resizePass).toHaveBeenCalledTimes(1)
	})
})
