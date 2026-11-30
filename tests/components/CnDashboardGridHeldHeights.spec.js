/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A dashboard does not move under the reader while it loads: GridStack places
 * the cards without its transition, and with `heightMemoryKey` a size-to-content
 * cell starts at the height it settled at last time, held there while its
 * widget loads, then sized to its content once the grid is quiet.
 *
 * @spec openspec/changes/dashboard-cells-keep-their-height/specs/dashboard-grid/spec.md#requirement-a-size-to-content-cell-starts-at-its-remembered-height
 * @spec openspec/changes/dashboard-cells-keep-their-height/specs/dashboard-grid/spec.md#requirement-a-held-height-is-released-once-the-widgets-have-loaded
 * @spec openspec/changes/dashboard-cells-keep-their-height/specs/dashboard-grid/spec.md#requirement-the-cards-are-drawn-at-their-places-on-load
 */
import { mount } from '@vue/test-utils'
import { GridStack } from 'gridstack'
import CnDashboardGrid, { readHeldRows, writeHeights } from '../../src/components/CnDashboardGrid/CnDashboardGrid.vue'

const KEY = 'admin:dossiq:Dashboard:page'
const STORE = 'cn-grid-heights:' + KEY
const layout = [
	{ id: 'chart', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 4, sizeToContent: true },
	{ id: 'list', gridX: 6, gridY: 0, gridWidth: 6, gridHeight: 4, sizeToContent: true },
	{ id: 'fixed', gridX: 0, gridY: 4, gridWidth: 12, gridHeight: 2 },
]
const width = () => Math.round(window.innerWidth / 100)
const remember = (heights, rowSplit = 80) => window.localStorage.setItem(STORE, JSON.stringify({ rowSplit, width: width(), heights }))

describe('CnDashboardGrid: remembered heights', () => {
	beforeEach(() => {
		window.localStorage.clear()
		jest.useRealTimers()
	})

	it('reads remembered rows only for the same row split and viewport width', () => {
		remember({ chart: 270, list: 316, fixed: 99, gone: 5 })
		expect(readHeldRows(KEY, false, 80, layout)).toEqual({ chart: 270, list: 316, fixed: 99 })
		expect(readHeldRows(KEY, false, 1, layout)).toBeNull()
		expect(readHeldRows(KEY, true, 80, layout)).toBeNull()
		expect(readHeldRows('', false, 80, layout)).toBeNull()
		expect(readHeldRows(KEY, false, 80, [layout[2]])).toBeNull()
		window.localStorage.setItem(STORE, JSON.stringify({ rowSplit: 80, width: width() + 3, heights: { chart: 270 } }))
		expect(readHeldRows(KEY, false, 80, layout)).toBeNull()
		window.localStorage.setItem(STORE, '{not json')
		expect(readHeldRows(KEY, false, 80, layout)).toBeNull()
	})

	it('writes the heights with what they hold for, but not for a reflowed grid', () => {
		writeHeights(KEY, { rowSplit: 80, columns: 12, heights: { chart: 270 } }, 12)
		expect(JSON.parse(window.localStorage.getItem(STORE))).toEqual({ rowSplit: 80, width: width(), heights: { chart: 270 } })
		window.localStorage.clear()
		writeHeights(KEY, { rowSplit: 80, columns: 1, heights: { chart: 900 } }, 12)
		expect(window.localStorage.getItem(STORE)).toBeNull()
	})

	it('survives blocked storage', () => {
		const get = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('blocked')
		})
		const set = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('blocked')
		})
		expect(readHeldRows(KEY, false, 80, layout)).toBeNull()
		expect(() => writeHeights(KEY, { rowSplit: 80, columns: 12, heights: { chart: 1 } }, 12)).not.toThrow()
		get.mockRestore()
		set.mockRestore()
	})

	it('starts each size-to-content cell at its remembered height, held as its minimum', () => {
		remember({ chart: 270, list: 316 })
		const wrapper = mount(CnDashboardGrid, { propsData: { layout, heightMemoryKey: KEY, float: false } })
		const el = (id) => wrapper.find(`[gs-id="${id}"]`).element
		expect(el('chart').getAttribute('gs-h')).toBe('270')
		expect(el('chart').getAttribute('gs-min-h')).toBe('270')
		expect(el('list').getAttribute('gs-h')).toBe('316')
		expect(el('fixed').getAttribute('gs-h')).toBe('160')
		wrapper.unmount()
	})

	it('starts at the layout height without a key or anything remembered', () => {
		remember({ chart: 270 })
		const wrapper = mount(CnDashboardGrid, { propsData: { layout, float: false } })
		expect(wrapper.find('[gs-id="chart"]').element.getAttribute('gs-h')).toBe('320')
		expect(wrapper.find('[gs-id="chart"]').element.getAttribute('gs-min-h')).toBe('1')
		wrapper.unmount()
	})

	it('releases the hold once quiet, sizes the held cells to their content and keeps the drawn attributes', async () => {
		jest.useFakeTimers()
		remember({ chart: 270, list: 316 })
		const wrapper = mount(CnDashboardGrid, { propsData: { layout, heightMemoryKey: KEY, float: false } })
		const el = (id) => wrapper.find(`[gs-id="${id}"]`).element
		el('chart').gridstackNode = { minH: 270 }
		el('list').gridstackNode = { minH: 316 }
		const measure = jest.spyOn(wrapper.vm, 'resizeCellsMeasuredFirst').mockImplementation(() => {})
		jest.advanceTimersByTime(499)
		expect(measure).not.toHaveBeenCalled()
		jest.advanceTimersByTime(1)
		expect(wrapper.vm.heldRows).toBeNull()
		expect(el('chart').gridstackNode.minH).toBe(1)
		expect(el('chart').getAttribute('gs-min-h')).toBe('1')
		expect(measure).toHaveBeenCalledWith([el('chart'), el('list')])
		// A later render must not patch GridStack's sized cell back to the layout height.
		wrapper.vm.$forceUpdate()
		await wrapper.vm.$nextTick()
		expect(el('chart').getAttribute('gs-h')).toBe('270')
		wrapper.unmount()
	})

	it('keeps holding while a size-to-content cell shows a loading indicator, up to 4s', () => {
		jest.useFakeTimers()
		remember({ chart: 270 })
		const wrapper = mount(CnDashboardGrid, {
			propsData: { layout, heightMemoryKey: KEY, float: false },
			slots: { widget: '<div><span class="loading-icon" /></div>' },
		})
		jest.advanceTimersByTime(2000)
		expect(wrapper.vm.heldRows).toEqual({ chart: 270 })
		jest.advanceTimersByTime(2600)
		expect(wrapper.vm.heldRows).toBeNull()
		wrapper.unmount()
	})

	it('drops the hold when editing starts', async () => {
		remember({ chart: 270 })
		const wrapper = mount(CnDashboardGrid, { propsData: { layout, heightMemoryKey: KEY, float: false } })
		await wrapper.setProps({ editable: true })
		expect(wrapper.vm.heldRows).toBeNull()
		wrapper.unmount()
	})

	it('remembers the settled heights a second after the last change', () => {
		jest.useFakeTimers()
		const wrapper = mount(CnDashboardGrid, { propsData: { layout, heightMemoryKey: KEY, float: false } })
		wrapper.vm.grid.engine.nodes = [{ id: 'chart', h: 280 }, { id: 'list', h: 300 }, { id: 'fixed', h: 160 }]
		jest.advanceTimersByTime(1000)
		expect(JSON.parse(window.localStorage.getItem(STORE)).heights).toEqual({ chart: 280, list: 300 })
		wrapper.unmount()
	})
})

describe('CnDashboardGrid: cards are placed without the slide-in', () => {
	it('builds GridStack without animation and turns it on two frames later', () => {
		const frames = []
		const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation((run) => {
			frames.push(run)
			return frames.length
		})
		const original = GridStack.init.getMockImplementation()
		let instance
		GridStack.init.mockImplementationOnce((opts, el) => {
			instance = original(opts, el)
			instance.opts = { ...opts }
			instance.setAnimation = jest.fn()
			return instance
		})
		const wrapper = mount(CnDashboardGrid, { propsData: { layout, float: false } })
		expect(GridStack.init.mock.calls.at(-1)[0].animate).toBe(false)
		expect(instance.setAnimation).not.toHaveBeenCalled()
		while (frames.length) {
			frames.shift()()
		}
		expect(instance.setAnimation).toHaveBeenCalledWith(true)
		raf.mockRestore()
		wrapper.unmount()
	})
})
