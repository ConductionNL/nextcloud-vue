/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * createLeanWebHistory: vue-router's web history without the forced style
 * recalculation it pays when the page is left.
 *
 * vue-router saves the window scroll position into `history.state` when the
 * page becomes hidden (pagehide / visibilitychange). It reads
 * `window.scrollX/scrollY` at that moment, and the style is dirty then, so the
 * read forces a full restyle and layout of the page being left (~30 ms on a
 * launchpad dashboard). The next page cannot commit until it has run. This
 * history keeps the same saved state, but tracks the window scroll on its
 * `scroll` events, so leaving the page reads no layout.
 *
 * @module utils/leanWebHistory
 * @spec openspec/changes/lean-web-history/specs/lean-web-history/spec.md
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
 * @spec openspec/changes/lean-web-history/specs/lean-web-history/spec.md#requirement-leaving-a-page-reads-no-layout
 */
export function createLeanWebHistory(createWebHistory, base) {
	if (typeof createWebHistory !== 'function') {
		throw new TypeError('createLeanWebHistory needs vue-router\'s createWebHistory')
	}
	if (typeof window === 'undefined' || typeof document === 'undefined') {
		return createWebHistory(base)
	}
	const { history, captured } = captureUnloadListeners(() => createWebHistory(base))
	// Not vue-router's shape (one listener on both events): leave it alone.
	if (captured.length !== 2 || captured[0][2] !== captured[1][2]) {
		return history
	}
	captured.forEach(([target, type, listener]) => target.removeEventListener(type, listener))

	// A window that never scrolled is at 0,0; a restored or scripted scroll fires `scroll`.
	let scroll = { left: 0, top: 0 }
	const onScroll = () => {
		scroll = { left: window.scrollX, top: window.scrollY }
	}
	const saveScroll = () => {
		if (document.visibilityState !== 'hidden') {
			return
		}
		const state = window.history.state
		if (!state) {
			return
		}
		window.history.replaceState({ ...state, scroll }, '')
	}
	window.addEventListener('scroll', onScroll, { passive: true })
	window.addEventListener('pagehide', saveScroll)
	document.addEventListener('visibilitychange', saveScroll)

	const destroy = history.destroy
	history.destroy = function() {
		window.removeEventListener('scroll', onScroll)
		window.removeEventListener('pagehide', saveScroll)
		document.removeEventListener('visibilitychange', saveScroll)
		return destroy.apply(this, arguments)
	}
	return history
}
