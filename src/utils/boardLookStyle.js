/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * boardLookStyle: the board-look rules switch on only where the board look is used.
 *
 * The board look's stylesheets (css/look-board*.css) hold some 260 rules with
 * `:has()`. A browser builds `:has()` invalidation for every such rule in an
 * active stylesheet, whatever its ancestor class, and a dashboard's DOM churn
 * pays for it on every load (150-250 ms warm in an app that never draws the
 * board look). The published ESM build therefore puts those rules in their own
 * `<style data-cn-library-board media="not all">`, right after the library
 * sheet (see installLibraryStyle). A sheet whose media never matches takes no
 * part in style matching or invalidation. The first component that resolves
 * the board look calls {@link enableBoardLookStyle} during setup, before its
 * first render, so there is no unstyled frame.
 *
 * Apps bundle the library with webpack, which drops the ESM entry's bare
 * `import './library-style.js'` (the file is not in package.json#sideEffects),
 * so their library rules come from their own `css/index.css` import. That
 * sheet comes WITHOUT the board-look block; when no board sheet is on the page
 * yet, {@link enableBoardLookStyle} adds one from the rules the build put in
 * boardLookSheet.js, right after the library sheet.
 *
 * The flag is kept on `<html>` (`data-cn-board-look`), so a newer build that
 * replaces the board sheet later installs it switched on. Consumers that
 * bundle the library source get every rule in one sheet, as before; there
 * this is a no-op apart from the flag.
 *
 * Overlays that Nextcloud teleports to `<body>` (menus, dropdowns, the modal
 * mask) follow the board look while a board-look surface is on the page and
 * no Nextcloud-look surface is. The rules used to say that with
 * `body:has(.cn-look-board):not(:has(.cn-look-nextcloud))`; a `<body>` that is
 * a `:has()` subject makes every DOM insert restyle the whole page (a
 * LaunchPad workspace load: ~4,000 extra elements restyled, ~90 ms). The
 * rules now start with `html[data-cn-board-look][data-cn-board-overlays]`
 * (the same specificity), and {@link watchBoardOverlays} keeps
 * {@link BOARD_OVERLAY_FLAG} equal to that condition.
 *
 * @module utils/boardLookStyle
 */

import { BOARD_LOOK_BUILT, BOARD_LOOK_CSS } from './boardLookSheet.js'

/**
 * The attribute on `<html>` that says the board look is in use on this page.
 *
 * @type {string}
 */
export const BOARD_LOOK_FLAG = 'data-cn-board-look'

/**
 * The attribute on `<html>` that says teleported overlays follow the board
 * look: a `.cn-look-board` surface is on the page and no `.cn-look-nextcloud` one.
 *
 * @type {string}
 */
export const BOARD_OVERLAY_FLAG = 'data-cn-board-overlays'

/** Documents whose overlay flag is already watched. */
const watched = new WeakSet()

/**
 * Set or clear {@link BOARD_OVERLAY_FLAG} from the surfaces on the page now.
 *
 * @param {Document} target The document.
 * @return {boolean} Whether the flag is set.
 * @spec openspec/specs/library-stylesheet/spec.md#requirement-teleported-overlays-follow-the-board-look-without-a-body-has-rule
 */
export function syncBoardOverlayFlag(target) {
	const on = Boolean(target.querySelector('.cn-look-board')) && !target.querySelector('.cn-look-nextcloud')
	const root = target.documentElement
	if (on !== root.hasAttribute(BOARD_OVERLAY_FLAG)) {
		root.toggleAttribute(BOARD_OVERLAY_FLAG, on)
	}
	return on
}

/** The surface classes {@link syncBoardOverlayFlag} reads. */
const LOOK_SELECTOR = '.cn-look-board, .cn-look-nextcloud'
const LOOK_CLASS = /(^|\s)cn-look-(board|nextcloud)(\s|$)/

/**
 * Whether an added or removed node is, or holds, a board-look or Nextcloud-look surface.
 *
 * @param {Node} node The node.
 * @return {boolean} True when it can change the overlay flag.
 */
function holdsLookSurface(node) {
	if (!node || node.nodeType !== 1) {
		return false
	}
	return LOOK_CLASS.test(node.getAttribute('class') || '') || Boolean(node.querySelector(LOOK_SELECTOR))
}

/**
 * Whether a batch of DOM changes can change {@link BOARD_OVERLAY_FLAG}: it adds
 * or removes a look surface, or puts a look class on or off an element. A
 * page load inserts thousands of other nodes, and asking the whole document
 * again after each batch scanned it end to end (no `.cn-look-nextcloud` to
 * stop at) dozens of times per load.
 *
 * @param {MutationRecord[]} records The observer's records.
 * @return {boolean} True when the flag must be checked again.
 * @spec openspec/specs/library-stylesheet/spec.md#requirement-the-overlay-flag-is-checked-again-only-when-a-look-surface-changes
 */
export function touchesLookSurface(records) {
	for (const record of records || []) {
		if (record.type === 'attributes') {
			if (LOOK_CLASS.test(record.oldValue || '') || LOOK_CLASS.test(record.target?.getAttribute?.('class') || '')) {
				return true
			}
			continue
		}
		for (const list of [record.addedNodes, record.removedNodes]) {
			for (const node of list || []) {
				if (holdsLookSurface(node)) {
					return true
				}
			}
		}
	}
	return false
}

/**
 * Keep {@link BOARD_OVERLAY_FLAG} in step with the page: once now, then after
 * every batch of DOM changes that adds, removes or reclasses a look surface
 * (see {@link touchesLookSurface}). The observer runs before the browser
 * renders, so an overlay never paints in the wrong look. Idempotent per document.
 *
 * @param {Document} target The document.
 * @return {boolean} True when this call started watching.
 * @spec openspec/specs/library-stylesheet/spec.md#requirement-teleported-overlays-follow-the-board-look-without-a-body-has-rule
 * @spec openspec/specs/library-stylesheet/spec.md#requirement-the-overlay-flag-is-checked-again-only-when-a-look-surface-changes
 */
export function watchBoardOverlays(target) {
	if (!target || !target.documentElement || watched.has(target)) {
		return false
	}
	watched.add(target)
	syncBoardOverlayFlag(target)
	const View = target.defaultView
	if (View && typeof View.MutationObserver === 'function') {
		new View.MutationObserver((records) => {
			if (touchesLookSurface(records)) {
				syncBoardOverlayFlag(target)
			}
		}).observe(target.documentElement, {
			subtree: true,
			childList: true,
			attributes: true,
			attributeOldValue: true,
			attributeFilter: ['class'],
		})
	}
	return true
}

/**
 * Switch the board-look rules on for this page. Idempotent and cheap after the first call.
 *
 * @param {Document} [doc] The document (defaults to the global one).
 * @return {boolean} True when the call switched the rules on, false when they already were or there is no document.
 * @spec openspec/specs/library-stylesheet/spec.md#requirement-the-board-look-rules-are-active-only-where-the-board-look-is-used
 */
export function enableBoardLookStyle(doc) {
	const target = doc || (typeof document !== 'undefined' ? document : null)
	if (!target || !target.documentElement) {
		return false
	}
	const root = target.documentElement
	watchBoardOverlays(target)
	if (root.hasAttribute(BOARD_LOOK_FLAG)) {
		return false
	}
	root.setAttribute(BOARD_LOOK_FLAG, '')
	const boards = target.querySelectorAll('style[data-cn-library-board]')
	boards.forEach((style) => style.removeAttribute('media'))
	if (boards.length === 0 && BOARD_LOOK_CSS !== '') {
		addBoardSheet(target, BOARD_LOOK_CSS, BOARD_LOOK_BUILT)
	}
	return true
}

/**
 * The comment the build leaves in the library sheet where the board-look block was.
 *
 * @type {string}
 */
export const BOARD_LOOK_SLOT = '/*! cn-board-look-slot */'

/**
 * Put the board-look rules on the page as `<style data-cn-library-board>`,
 * right after the library sheet (the `<style>` holding {@link BOARD_LOOK_SLOT}
 * or `data-cn-library`), so they come after the base rules they refine and
 * before the app's own stylesheets; at the end of `<head>` when there is none.
 *
 * @param {Document} target The document.
 * @param {string} css The board-look rules.
 * @param {string} built The build time of those rules.
 * @return {HTMLStyleElement} The added sheet.
 * @spec openspec/specs/library-stylesheet/spec.md#requirement-an-app-bundle-carries-the-board-look-rules-switched-off
 */
export function addBoardSheet(target, css, built) {
	const board = target.createElement('style')
	board.setAttribute('data-cn-library-board', String(built || ''))
	board.textContent = css
	const anchor = target.querySelector('style[data-cn-library]')
		|| Array.from(target.querySelectorAll('style')).find((style) => (style.textContent || '').includes(BOARD_LOOK_SLOT))
	if (anchor && anchor.parentNode) {
		anchor.parentNode.insertBefore(board, anchor.nextSibling)
	} else {
		(target.head || target.documentElement).appendChild(board)
	}
	return board
}
