/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Leaving a page reads no layout: vue-router's web history reads the window
 * scroll when the page is left, which forces a full restyle of the page being
 * left. The lean history saves the same position (vue-router 5: its
 * sessionStorage scroll map; vue-router 4: history.state.scroll) from the
 * position the window reported on its `scroll` events.
 *
 * @spec openspec/specs/lean-web-history/spec.md
 */
const { createWebHistory } = require('vue-router')
const { createLeanWebHistory } = require('../../src/utils/leanWebHistory.js')

const SCROLL_KEY = 'vue-router:scroll'

function setVisibility(state) {
	Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
}

function leave() {
	setVisibility('hidden')
	window.dispatchEvent(new Event('pagehide'))
	document.dispatchEvent(new Event('visibilitychange'))
}

function savedPositions() {
	return JSON.parse(window.sessionStorage.getItem(SCROLL_KEY) || '{}')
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

/**
 * A history factory with vue-router 4's unload shape: one listener on both
 * pagehide and visibilitychange that stores the scroll in history.state.
 */
function router4Factory() {
	const listener = () => {
		if (document.visibilityState === 'hidden') {
			window.history.replaceState({ ...window.history.state, scroll: { left: window.scrollX, top: window.scrollY } }, '')
		}
	}
	window.addEventListener('pagehide', listener)
	document.addEventListener('visibilitychange', listener)
	return {
		location: '/',
		destroy() {
			window.removeEventListener('pagehide', listener)
			document.removeEventListener('visibilitychange', listener)
		},
	}
}

describe('createLeanWebHistory', () => {
	let history

	beforeEach(() => {
		window.history.replaceState(null, '', '/apps/launchpad/')
		window.history.scrollRestoration = 'manual'
		window.sessionStorage.clear()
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
		window.history.scrollRestoration = 'auto'
		window.sessionStorage.clear()
		setVisibility('visible')
		setScroll(0, 0)
	})

	it('vue-router\'s own history reads the window scroll on leave (the cost)', () => {
		history = createWebHistory('/apps/launchpad')
		reads = 0
		leave()
		expect(reads).toBeGreaterThan(0)
	})

	it('saves the scroll on leave without reading the window scroll', () => {
		history = createLeanWebHistory(createWebHistory, '/apps/launchpad')
		const key = window.history.state.position + '/'
		reads = 0
		leave()
		expect(reads).toBe(0)
		expect(savedPositions()[key]).toEqual({ left: 0, top: 0 })
	})

	it('saves under the key vue-router itself uses', () => {
		history = createWebHistory('/apps/launchpad')
		setScroll(5, 6)
		leave()
		const own = Object.keys(savedPositions())
		expect(own).toHaveLength(1)
		history.destroy()
		window.sessionStorage.clear()
		setVisibility('visible')
		history = createLeanWebHistory(createWebHistory, '/apps/launchpad')
		setScroll(5, 6)
		window.dispatchEvent(new Event('scroll'))
		leave()
		expect(Object.keys(savedPositions())).toEqual(own)
	})

	it('saves the position the last scroll event reported', () => {
		history = createLeanWebHistory(createWebHistory, '/apps/launchpad')
		const key = window.history.state.position + '/'
		setScroll(12, 340)
		window.dispatchEvent(new Event('scroll'))
		leave()
		expect(savedPositions()[key]).toEqual({ left: 12, top: 340 })
	})

	it('keeps the positions already saved', () => {
		window.sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ '0/other': { left: 1, top: 2 } }))
		history = createLeanWebHistory(createWebHistory, '/apps/launchpad')
		leave()
		expect(savedPositions()['0/other']).toEqual({ left: 1, top: 2 })
	})

	it('saves nothing while scroll restoration is automatic', () => {
		window.history.scrollRestoration = 'auto'
		history = createLeanWebHistory(createWebHistory, '/apps/launchpad')
		leave()
		expect(window.sessionStorage.getItem(SCROLL_KEY)).toBeNull()
	})

	it('keeps vue-router 4\'s shape: history.state.scroll once hidden, no layout read', () => {
		window.history.replaceState({ current: '/' }, '')
		history = createLeanWebHistory(router4Factory, '/apps/launchpad')
		setScroll(7, 80)
		window.dispatchEvent(new Event('scroll'))
		window.dispatchEvent(new Event('pagehide'))
		expect(window.history.state.scroll).toBeUndefined()
		reads = 0
		leave()
		expect(reads).toBe(0)
		expect(window.history.state.scroll).toEqual({ left: 7, top: 80 })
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
		history = createLeanWebHistory(createWebHistory, '/apps/launchpad')
		history.destroy()
		history = null
		const windowTypes = removeWindow.mock.calls.map(([type]) => type)
		expect(windowTypes).toEqual(expect.arrayContaining(['scroll', 'pagehide', 'popstate']))
		leave()
		expect(window.sessionStorage.getItem(SCROLL_KEY)).toBeNull()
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
