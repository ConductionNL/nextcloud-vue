/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Where an index page was scrolled to, kept for the way back.
 *
 * A row opens its record as a page of its own, so the list unmounts. Coming
 * back with Back used to draw the list at the top again: the page that
 * scrolls is an element of the app shell, not the window, so the router's
 * own scroll restoration never sees it. The offset is kept per address in
 * sessionStorage and put back only on a history step (Back or forward),
 * never on a fresh visit from the menu.
 *
 * @spec openspec/specs/index-page-keeps-its-place-on-back/spec.md
 */

const PREFIX = 'cn-list-scroll:'

/**
 * The element that scrolls the page holding `el`: the nearest ancestor that
 * both may scroll (`overflow-y` auto/scroll/overlay) and has more to show.
 * Content that merely overflows its own box is not a scroller.
 *
 * @param {Element|null} el An element inside the page.
 * @return {Element|null} The scroller, or the document's.
 */
export function scrollerOf(el) {
	if (typeof window === 'undefined') {
		return null
	}
	let node = el && el.nodeType === 1 ? el.parentElement : null
	while (node && node !== document.body && node !== document.documentElement) {
		const overflowY = window.getComputedStyle(node).overflowY
		if (['auto', 'scroll', 'overlay'].includes(overflowY) && node.scrollHeight > node.clientHeight + 1) {
			return node
		}
		node = node.parentElement
	}
	return document.scrollingElement || document.documentElement
}

/**
 * Keep an offset for an address. Zero clears it.
 *
 * @param {string} key The list's address (route fullPath).
 * @param {number} top The scroll offset in pixels.
 * @return {void}
 */
export function rememberListScroll(key, top) {
	if (!key || typeof window === 'undefined') {
		return
	}
	try {
		if (Number.isFinite(top) && top > 0) {
			window.sessionStorage.setItem(PREFIX + key, String(Math.round(top)))
		} else {
			window.sessionStorage.removeItem(PREFIX + key)
		}
	} catch {
		// Storage refused (private mode, quota): the list opens at the top.
	}
}

/**
 * The offset kept for an address, or 0.
 *
 * @param {string} key The list's address.
 * @return {number} The offset in pixels.
 */
export function recallListScroll(key) {
	if (!key || typeof window === 'undefined') {
		return 0
	}
	try {
		const top = Number(window.sessionStorage.getItem(PREFIX + key))
		return Number.isFinite(top) && top > 0 ? top : 0
	} catch {
		return 0
	}
}

/**
 * Whether this page was reached by a history step. Vue Router 4 writes the
 * entry ahead of this one into `history.state.forward`, which a push leaves
 * null and Back fills in.
 *
 * @return {boolean}
 */
export function arrivedByHistoryStep() {
	if (typeof window === 'undefined' || !window.history) {
		return false
	}
	const state = window.history.state
	return Boolean(state && typeof state === 'object' && state.forward)
}

/**
 * How long a way back waits for the rows before it gives up on them.
 *
 * Back reloads the list, and on a busy instance the rows (and the cards
 * that size them) land well after four seconds: the dossiq queue answered
 * its first page at ~5 s on a cold sandbox and the old 4 s wait then put
 * the list at 0, or clamped to the half-drawn list (4388 of 8114 px). The
 * reader scrolling first still ends the wait at once, so a long wait never
 * moves a page the reader has taken over.
 */
export const RESTORE_WAIT_MS = 20000

/**
 * Put a scroller back at `top` once its content is tall enough, trying each
 * frame for up to `timeoutMs` while the rows arrive. The reader scrolling
 * first wins.
 *
 * @param {function(): (Element|null)} getScroller Finds the scroller (it may appear late).
 * @param {number} top The offset to restore.
 * @param {number} [timeoutMs] How long to wait for the rows.
 * @return {function(): void} Stops the attempt.
 */
export function restoreListScroll(getScroller, top, timeoutMs = RESTORE_WAIT_MS) {
	if (!(top > 0) || typeof window === 'undefined') {
		return () => {}
	}
	const raf = window.requestAnimationFrame || ((fn) => window.setTimeout(fn, 16))
	const started = Date.now()
	let stopped = false
	let touched = false
	const onUser = () => {
		touched = true
	}
	window.addEventListener('wheel', onUser, { passive: true, once: true })
	window.addEventListener('touchmove', onUser, { passive: true, once: true })
	window.addEventListener('keydown', onUser, { once: true })
	const stop = () => {
		stopped = true
		window.removeEventListener('wheel', onUser)
		window.removeEventListener('touchmove', onUser)
		window.removeEventListener('keydown', onUser)
	}
	const attempt = () => {
		if (stopped || touched) {
			stop()
			return
		}
		const el = getScroller()
		if (el && el.scrollHeight - el.clientHeight >= top) {
			el.scrollTop = top
			stop()
			return
		}
		if (Date.now() - started >= timeoutMs) {
			if (el) {
				el.scrollTop = top
			}
			stop()
			return
		}
		raf(attempt)
	}
	raf(attempt)
	return stop
}
