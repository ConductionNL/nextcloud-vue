/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * createLeanWebHistory: vue-router's web history without the forced style
 * recalculation it pays when the page is left.
 *
 * vue-router saves the window scroll position when the page is left. It reads
 * `window.scrollX/scrollY` at that moment, and the style is dirty then, so the
 * read forces a full restyle and layout of the page being left (~30 ms on a
 * launchpad dashboard). The next page cannot commit until it has run. This
 * history saves the same position, but tracks the window scroll on its
 * `scroll` events, so leaving the page reads no layout.
 *
 * Two router shapes are recognised:
 * - vue-router 5: one `pagehide` listener (no `visibilitychange`); when
 *   `history.scrollRestoration` is `manual` it stores the position in
 *   `sessionStorage['vue-router:scroll']` under `<state.position><path>`.
 * - vue-router 4: one listener on both `pagehide` and `visibilitychange`; it
 *   stores the position as `scroll` in `history.state` once the page is hidden.
 * Any other shape is returned unchanged.
 *
 * @module utils/leanWebHistory
 * @spec openspec/specs/lean-web-history/spec.md
 */

/**
 * Run `create` while recording the unload listeners it registers.
 *
 * @param {() => object} create The history factory call.
 * @return {{history: object, captured: Array<[EventTarget, string, (event: Event) => void]>}} The history and its pagehide / visibilitychange listeners.
 */
function captureUnloadListeners(create) {
	const captured = []
	const watch = (target, type) => {
		const original = target.addEventListener
		const own = Object.getOwnPropertyDescriptor(target, 'addEventListener')
		target.addEventListener = function(eventType, listener, options) {
			if (eventType === type && typeof listener === 'function') {
				captured.push([target, eventType, listener])
			}
			return original.call(this, eventType, listener, options)
		}
		return () => {
			if (own) {
				Object.defineProperty(target, 'addEventListener', own)
			} else {
				delete target.addEventListener
			}
		}
	}
	const restore = [watch(window, 'pagehide'), watch(document, 'visibilitychange')]
	try {
		return { history: create(), captured }
	} finally {
		restore.forEach((undo) => undo())
	}
}

/**
 * Create vue-router's web history, with the scroll save on leaving the page
 * done from the tracked scroll position instead of a layout read.
 *
 * The library does not depend on vue-router: pass its `createWebHistory`.
 * Without a window (SSR, tests without a DOM) this is `createWebHistory(base)`.
 *
 * @example
 * import { createRouter, createWebHistory } from 'vue-router'
 * import { createLeanWebHistory } from '@conduction/nextcloud-vue'
 * const router = createRouter({ history: createLeanWebHistory(createWebHistory, '/apps/myapp'), routes })
 *
 * @param {(base?: string) => object} createWebHistory vue-router's `createWebHistory`.
 * @param {string} [base] The router base.
 * @return {object} The router history.
 * @spec openspec/specs/lean-web-history/spec.md#requirement-leaving-a-page-reads-no-layout
 */
export function createLeanWebHistory(createWebHistory, base) {
	if (typeof createWebHistory !== 'function') {
		throw new TypeError('createLeanWebHistory needs vue-router\'s createWebHistory')
	}
	if (typeof window === 'undefined' || typeof document === 'undefined') {
		return createWebHistory(base)
	}
	const { history, captured } = captureUnloadListeners(() => createWebHistory(base))
	const onHide = captured.filter(([, type]) => type === 'pagehide')
	const onVisibility = captured.filter(([, type]) => type === 'visibilitychange')
	let save
	if (onHide.length === 1 && onVisibility.length === 0) {
		save = saveLikeRouter5(history)
	} else if (onHide.length === 1 && onVisibility.length === 1 && onHide[0][2] === onVisibility[0][2]) {
		save = saveLikeRouter4
	} else {
		// Not a vue-router shape this module knows: leave it alone.
		return history
	}
	captured.forEach(([target, type, listener]) => target.removeEventListener(type, listener))

	// A window that never scrolled is at 0,0; a restored or scripted scroll fires `scroll`.
	let scroll = { left: 0, top: 0 }
	const onScroll = () => {
		scroll = { left: window.scrollX, top: window.scrollY }
	}
	const saveScroll = (event) => save(scroll, event)
	window.addEventListener('scroll', onScroll, { passive: true })
	window.addEventListener('pagehide', saveScroll)
	if (onVisibility.length) {
		document.addEventListener('visibilitychange', saveScroll)
	}

	const destroy = history.destroy
	history.destroy = function() {
		window.removeEventListener('scroll', onScroll)
		window.removeEventListener('pagehide', saveScroll)
		document.removeEventListener('visibilitychange', saveScroll)
		return destroy.apply(this, arguments)
	}
	return history
}

/**
 * vue-router 5's key of the scroll positions it keeps in `sessionStorage`.
 *
 * @type {string}
 */
const ROUTER5_SCROLL_KEY = 'vue-router:scroll'

/**
 * The saver for vue-router 5: on `pagehide`, store the position of the current
 * entry in the router's `sessionStorage` scroll map, as its own listener does.
 *
 * @param {object} history The router history (its `location` is the current path).
 * @return {(scroll: {left: number, top: number}) => void} The saver.
 * @spec openspec/specs/lean-web-history/spec.md#requirement-leaving-a-page-reads-no-layout
 */
function saveLikeRouter5(history) {
	return (scroll) => {
		if (window.history.scrollRestoration !== 'manual') {
			return
		}
		const state = window.history.state
		const key = (state ? state.position : -1) + history.location
		let positions = {}
		try {
			const stored = JSON.parse(window.sessionStorage.getItem(ROUTER5_SCROLL_KEY))
			if (stored && typeof stored === 'object') {
				positions = stored
			}
		} catch {
			// An unreadable map starts empty, as vue-router does.
		}
		positions[key] = { ...scroll }
		try {
			window.sessionStorage.setItem(ROUTER5_SCROLL_KEY, JSON.stringify(positions))
		} catch {
			// Storage full or blocked: vue-router ignores this too.
		}
	}
}

/**
 * The saver for vue-router 4: once the page is hidden, store the position as
 * `scroll` in `history.state`.
 *
 * @param {{left: number, top: number}} scroll The tracked position.
 * @return {void}
 * @spec openspec/specs/lean-web-history/spec.md#requirement-leaving-a-page-reads-no-layout
 */
function saveLikeRouter4(scroll) {
	if (document.visibilityState !== 'hidden') {
		return
	}
	const state = window.history.state
	if (!state) {
		return
	}
	window.history.replaceState({ ...state, scroll }, '')
}
