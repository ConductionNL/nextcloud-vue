/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * menuTreeEdit — the moves of the menu widget's row editor (launchpad
 * menu-widget REQ-MENU-009, board LpMenuWidgetInstellen): up and down among
 * siblings, nest under the previous sibling, lift to the parent's level, and a
 * drop after another row, each refused when it would make a fourth level.
 * Every function returns a new tree and never mutates its input; a refused or
 * impossible move returns `null`. `announce()` gives the sentence a screen
 * reader hears after a move.
 */

import { translate as t } from '@nextcloud/l10n'
import { resolveWidgetText } from '../../utils/widgetText.js'

/** The deepest level a menu item may sit on (top level is 1). */
export const MAX_MENU_DEPTH = 3

/**
 * A deep copy of an item tree.
 *
 * @param {object[]} items the tree.
 * @return {object[]} the copy.
 */
function copy(items) {
	return (Array.isArray(items) ? items : []).map((item) => ({ ...item, children: copy(item?.children) }))
}

/**
 * The sibling list holding the item at a path, and its index in it.
 *
 * @param {object[]} items the tree.
 * @param {number[]} path the index path.
 * @return {{list: object[], index: number, parent: object|null}|null} the location, or null.
 */
function locate(items, path) {
	if (!Array.isArray(path) || path.length === 0) {
		return null
	}
	let list = items
	let parent = null
	for (let i = 0; i < path.length - 1; i++) {
		parent = list[path[i]]
		if (!parent) {
			return null
		}
		parent.children = Array.isArray(parent.children) ? parent.children : []
		list = parent.children
	}
	const index = path[path.length - 1]
	return index >= 0 && index < list.length ? { list, index, parent } : null
}

/**
 * How many levels an item spans: 1 for a leaf, 2 with children, 3 with grandchildren.
 *
 * @param {object} item the item.
 * @return {number} the height.
 */
export function subtreeHeight(item) {
	const children = Array.isArray(item?.children) ? item.children : []
	return 1 + children.reduce((max, child) => Math.max(max, subtreeHeight(child)), 0)
}

/**
 * Whether an item with the given height fits when its top sits on a level.
 *
 * @param {object} item the item.
 * @param {number} level the level its top would sit on.
 * @return {boolean} true when no row would end below level 3.
 */
function fits(item, level) {
	return level + subtreeHeight(item) - 1 <= MAX_MENU_DEPTH
}

/**
 * Move an item one place up or down among its siblings.
 *
 * @param {object[]} items the tree.
 * @param {number[]} path the item's path.
 * @param {-1|1} delta -1 for up, 1 for down.
 * @return {{items: object[], path: number[]}|null} the new tree and path, or null at the edge.
 */
export function moveAmongSiblings(items, path, delta) {
	const tree = copy(items)
	const at = locate(tree, path)
	const target = at ? at.index + delta : -1
	if (!at || target < 0 || target >= at.list.length) {
		return null
	}
	const [item] = at.list.splice(at.index, 1)
	at.list.splice(target, 0, item)
	return { items: tree, path: [...path.slice(0, -1), target] }
}

/**
 * Nest an item as the last child of its previous sibling (Alt+ArrowRight,
 * Level down). Refused for the first sibling and when it would make a
 * fourth level.
 *
 * @param {object[]} items the tree.
 * @param {number[]} path the item's path.
 * @return {{items: object[], path: number[]}|null} the new tree and path, or null.
 */
export function nestUnderPrevious(items, path) {
	const tree = copy(items)
	const at = locate(tree, path)
	if (!at || at.index === 0 || !fits(at.list[at.index], path.length + 1)) {
		return null
	}
	const [item] = at.list.splice(at.index, 1)
	const host = at.list[at.index - 1]
	host.children = Array.isArray(host.children) ? host.children : []
	host.children.push(item)
	return { items: tree, path: [...path.slice(0, -1), at.index - 1, host.children.length - 1] }
}

/**
 * Lift an item to its parent's level, right after the parent (Alt+ArrowLeft,
 * Level up). Refused on the top level.
 *
 * @param {object[]} items the tree.
 * @param {number[]} path the item's path.
 * @return {{items: object[], path: number[]}|null} the new tree and path, or null.
 */
export function liftToParent(items, path) {
	if (!Array.isArray(path) || path.length < 2) {
		return null
	}
	const tree = copy(items)
	const at = locate(tree, path)
	const parentAt = locate(tree, path.slice(0, -1))
	if (!at || !parentAt) {
		return null
	}
	const [item] = at.list.splice(at.index, 1)
	parentAt.list.splice(parentAt.index + 1, 0, item)
	return { items: tree, path: [...path.slice(0, -2), parentAt.index + 1] }
}

/**
 * Drop an item right after another row, at that row's level, or as the
 * first child of it (`asChild`). Refused onto itself or its own subtree, and
 * when it would make a fourth level.
 *
 * @param {object[]} items the tree.
 * @param {number[]} from the dragged item's path.
 * @param {number[]} onto the row it is dropped on.
 * @param {boolean} [asChild] true to drop it as the row's first child.
 * @return {{items: object[], path: number[]}|null} the new tree and path, or null.
 */
export function dropAfter(items, from, onto, asChild = false) {
	const inside = onto.length >= from.length && from.every((idx, i) => onto[i] === idx)
	if (inside) {
		return null
	}
	const level = asChild ? onto.length + 1 : onto.length
	const tree = copy(items)
	const source = locate(tree, from)
	const targetItem = locate(tree, onto)
	if (!source || !targetItem || !fits(source.list[source.index], level)) {
		return null
	}
	const targetRef = targetItem.list[targetItem.index]
	const [item] = source.list.splice(source.index, 1)
	if (asChild) {
		targetRef.children = Array.isArray(targetRef.children) ? targetRef.children : []
		targetRef.children.unshift(item)
		return { items: tree, path: [...pathOf(tree, targetRef), 0] }
	}
	const host = locate(tree, pathOf(tree, targetRef))
	host.list.splice(host.index + 1, 0, item)
	return { items: tree, path: [...pathOf(tree, targetRef).slice(0, -1), host.index + 1] }
}

/**
 * The path of an item object in a tree.
 *
 * @param {object[]} items the tree.
 * @param {object} needle the item.
 * @param {number[]} [prefix] the path so far.
 * @return {number[]|null} the path, or null.
 */
function pathOf(items, needle, prefix = []) {
	for (let i = 0; i < items.length; i++) {
		if (items[i] === needle) {
			return [...prefix, i]
		}
		const below = pathOf(Array.isArray(items[i].children) ? items[i].children : [], needle, [...prefix, i])
		if (below) {
			return below
		}
	}
	return null
}

/**
 * Whether an item may get a level down or a child added below it, which
 * the row menu shows disabled with "Three levels is the maximum".
 *
 * @param {object[]} items the tree.
 * @param {number[]} path the item's path.
 * @return {{levelDown: boolean, addBelow: boolean}} what is allowed.
 */
export function rowLimits(items, path) {
	const at = locate(copy(items), path)
	if (!at) {
		return { levelDown: false, addBelow: false }
	}
	return {
		levelDown: at.index > 0 && fits(at.list[at.index], path.length + 1),
		addBelow: path.length < MAX_MENU_DEPTH,
	}
}

/**
 * The rows of the editor: every item in reading order with its level and path.
 *
 * @param {object[]} items the tree.
 * @return {Array<{item: object, level: number, path: number[]}>} the rows.
 */
export function flattenRows(items) {
	const rows = []
	const walk = (list, prefix) => (Array.isArray(list) ? list : []).forEach((item, i) => {
		const path = [...prefix, i]
		rows.push({ item, level: path.length, path })
		walk(item?.children, path)
	})
	walk(items, [])
	return rows
}

/**
 * The sentence announced after a move: "Moved to position n of m under
 * <parent>", or "... at the top level" for a top-level item.
 *
 * @param {object[]} items the tree after the move.
 * @param {number[]} path the item's new path.
 * @return {string} the sentence.
 */
export function announce(items, path) {
	const at = locate(copy(items), path)
	if (!at) {
		return ''
	}
	const vars = { position: at.index + 1, count: at.list.length, parent: resolveWidgetText(at.parent?.label, '', '') }
	if (path.length === 1) {
		return t('nextcloud-vue', 'Moved to position {position} of {count} at the top level', vars)
	}
	return t('nextcloud-vue', 'Moved to position {position} of {count} under {parent}', vars)
}
