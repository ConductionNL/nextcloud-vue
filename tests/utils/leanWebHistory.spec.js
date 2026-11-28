/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Leaving a page reads no layout: vue-router's web history reads the window
 * scroll when the page becomes hidden, which forces a full restyle of the page
 * being left. The lean history saves the same `scroll` from the position the
 * window reported on its `scroll` events.
 *
 * @spec openspec/changes/lean-web-history/specs/lean-web-history/spec.md
 */
const { createWebHistory } = require('vue-router')
const { createLeanWebHistory } = require('../../src/utils/leanWebHistory.js')

function setVisibility(state) {
	Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
}

function hide() {
	setVisibility('hidden')
	window.dispatchEvent(new Event('pagehide'))
	document.dispatchEvent(new Event('visibilitychange'))
}

let reads = 0

function setScroll(left, top) {
	const read = (value) => () => {
		reads++
		return value
	}
	Object.defineProperty(window, 'scrollX', { configurable: true, get: read(left) })
	Object.defineProperty(window, 'scrollY', { configurable: true, get: read(top) })
}

describe('createLeanWebHistory', () => {
	let history

	beforeEach(() => {
		window.history.replaceState(null, '', '/apps/launchpad/')
		setVisibility('visible')
		reads = 0
		setScroll(0, 0)
	})

	afterEach(() => {
		if (history) {
			history.destroy()
			history = null
		}
		jest.restoreAllMocks()
		setVisibility('visible')
		setScroll(0, 0)
	})

	it('vue-router\'s own history reads the window scroll on hide (the cost)', () => {
		history = createWebHistory('/apps/launchpad')
		reads = 0
		hide()
		expect(reads).toBeGreaterThan(0)
	})

	it('saves the scroll on hide without reading the window scroll', () => {
		history = createLeanWebHistory(createWebHistory, '/apps/launchpad')
		reads = 0
		hide()
		expect(reads).toBe(0)
		expect(window.history.state.scroll).toEqual({ left: 0, top: 0 })
		expect(window.history.state.current).toBe('/')
	})

	it('saves the position the last scroll event reported', () => {
		history = createLeanWebHistory(createWebHistory, '/apps/launchpad')
		setScroll(12, 340)
		window.dispatchEvent(new Event('scroll'))
		hide()
		expect(window.history.state.scroll).toEqual({ left: 12, top: 340 })
	})

	it('does nothing while the page stays visible', () => {
		history = createLeanWebHistory(createWebHistory, '/apps/launchpad')
		window.dispatchEvent(new Event('pagehide'))
		expect(window.history.state.scroll).toBeNull()
	})

	it('restores addEventListener on window and document', () => {
		const windowAdd = window.addEventListener
		const documentAdd = document.addEventListener
		const windowOwn = Object.hasOwn(window, 'addEventListener')
		const documentOwn = Object.hasOwn(document, 'addEventListener')
		history = createLeanWebHistory(createWebHistory, '/apps/launchpad')
		expect(window.addEventListener).toBe(windowAdd)
		expect(document.addEventListener).toBe(documentAdd)
		expect(Object.hasOwn(window, 'addEventListener')).toBe(windowOwn)
		expect(Object.hasOwn(document, 'addEventListener')).toBe(documentOwn)
	})

	it('removes its listeners on destroy', () => {
		const removeWindow = jest.spyOn(window, 'removeEventListener')
		const removeDocument = jest.spyOn(document, 'removeEventListener')
		history = createLeanWebHistory(createWebHistory, '/apps/launchpad')
		history.destroy()
		history = null
		const windowTypes = removeWindow.mock.calls.map(([type]) => type)
		expect(windowTypes).toEqual(expect.arrayContaining(['scroll', 'pagehide', 'popstate']))
		expect(removeDocument.mock.calls.map(([type]) => type)).toContain('visibilitychange')
	})

	it('returns a history of another shape unchanged', () => {
		const other = { destroy: jest.fn(), location: '/' }
		const factory = jest.fn(() => other)
		expect(createLeanWebHistory(factory, '/base')).toBe(other)
		expect(factory).toHaveBeenCalledWith('/base')
		expect(other.destroy).toBe(other.destroy)
	})

	it('refuses a missing factory', () => {
		expect(() => createLeanWebHistory(null, '/')).toThrow(TypeError)
	})
})
