/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An index page keeps its place for the way back: the offset of the element
 * that scrolls the page is kept per address and put back on Back only.
 *
 * @spec openspec/specs/index-page-keeps-its-place-on-back/spec.md
 */
import { arrivedByHistoryStep, recallListScroll, rememberListScroll, restoreListScroll, scrollerOf } from '../../src/components/CnIndexPage/listScrollMemory.js'

/**
 * Give an element a scroll geometry jsdom does not compute.
 *
 * @param {Element} el The element.
 * @param {number} scrollHeight Its content height.
 * @param {number} clientHeight Its box height.
 * @return {Element} The element.
 */
function geometry(el, scrollHeight, clientHeight) {
	Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => scrollHeight })
	Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => clientHeight })
	return el
}

describe('index page scroll memory', () => {
	beforeEach(() => {
		window.sessionStorage.clear()
		document.body.innerHTML = ''
		window.history.replaceState(null, '', '/')
	})

	it('keeps an offset per address, and zero clears it', () => {
		rememberListScroll('/cases?page=2', 1542)
		expect(recallListScroll('/cases?page=2')).toBe(1542)
		expect(recallListScroll('/cases')).toBe(0)
		rememberListScroll('/cases?page=2', 0)
		expect(recallListScroll('/cases?page=2')).toBe(0)
	})

	it('finds the ancestor that scrolls, not one whose content merely overflows', () => {
		const shell = geometry(document.createElement('div'), 3000, 600)
		shell.style.overflowY = 'auto'
		const list = geometry(document.createElement('div'), 2900, 400)
		const row = document.createElement('div')
		list.appendChild(row)
		shell.appendChild(list)
		document.body.appendChild(shell)
		expect(scrollerOf(row)).toBe(shell)
	})

	it('restores only on a history step', () => {
		expect(arrivedByHistoryStep()).toBe(false)
		window.history.replaceState({ back: '/cases', current: '/cases', forward: '/cases/1' }, '', '/cases')
		expect(arrivedByHistoryStep()).toBe(true)
	})

	it('waits for the rows, then puts the scroller back', () => {
		jest.useFakeTimers()
		const raf = window.requestAnimationFrame
		window.requestAnimationFrame = (fn) => setTimeout(fn, 16)
		let height = 600
		const el = document.createElement('div')
		Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => height })
		Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => 600 })
		el.scrollTop = 0
		restoreListScroll(() => el, 1542)
		jest.advanceTimersByTime(50)
		expect(el.scrollTop).toBe(0)
		height = 3000
		jest.advanceTimersByTime(50)
		expect(el.scrollTop).toBe(1542)
		window.requestAnimationFrame = raf
		jest.useRealTimers()
	})

	it('still puts the scroller back when the rows take longer than four seconds', () => {
		// dossiq queue on a cold instance: the first page landed after ~5 s
		// and Back opened the list at the top (live, 7 Dec).
		jest.useFakeTimers()
		const raf = window.requestAnimationFrame
		window.requestAnimationFrame = (fn) => setTimeout(fn, 16)
		let height = 600
		const el = document.createElement('div')
		Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => height })
		Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => 600 })
		// A browser clamps scrollTop to what the content allows.
		let scrolled = 0
		Object.defineProperty(el, 'scrollTop', {
			configurable: true,
			get: () => scrolled,
			set: (v) => { scrolled = Math.max(0, Math.min(v, height - 600)) },
		})
		restoreListScroll(() => el, 8114)
		jest.advanceTimersByTime(6000)
		expect(el.scrollTop).toBe(0)
		height = 8776
		jest.advanceTimersByTime(50)
		expect(el.scrollTop).toBe(8114)
		window.requestAnimationFrame = raf
		jest.useRealTimers()
	})

	it('gives way when the reader scrolls first', () => {
		jest.useFakeTimers()
		const raf = window.requestAnimationFrame
		window.requestAnimationFrame = (fn) => setTimeout(fn, 16)
		const el = geometry(document.createElement('div'), 600, 600)
		el.scrollTop = 0
		restoreListScroll(() => el, 1542, 200)
		window.dispatchEvent(new Event('wheel'))
		jest.advanceTimersByTime(500)
		expect(el.scrollTop).toBe(0)
		window.requestAnimationFrame = raf
		jest.useRealTimers()
	})
})
