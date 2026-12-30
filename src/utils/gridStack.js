/**
 * Thin GridStack bootstrap shared by the drag/resize grids (CnDashboardGrid and
 * CnWidgetGrid's editable body slot). Keeps the GridStack option shape in one
 * place so the two engines stay consistent.
 *
 * @module utils/gridStack
 */

import { GridStack } from 'gridstack'
// `gridstack` is a peerDependency, not bundled — see the matching comment in
// CnDashboardGrid.vue. The consumer must install `gridstack` themselves and
// import its stylesheet (`gridstack/dist/gridstack.min.css`) from that same
// copy; nc-vue ships no GridStack CSS of its own so the JS driving the grid
// and the CSS sizing it can never come from two different versions.

/**
 * Initialise a GridStack instance on a `.grid-stack` element.
 *
 * @param {HTMLElement} el The `.grid-stack` container element.
 * @param {object} opts Options.
 * @param {number} opts.columns Column count.
 * @param {boolean} opts.editable Whether drag + resize are enabled.
 * @param {number} [opts.cellHeight] Cell height in px (default 80).
 * @param {number} [opts.margin] Grid margin in px (default 12).
 * @return {import('gridstack').GridStack} The GridStack instance.
 * @spec openspec/specs/dashboard-grid/spec.md#requirement-gridstack-integration-and-initialization
 */
export function initGridStack(el, opts) {
	const { columns, editable, cellHeight = 80, margin = 12 } = opts
	return GridStack.init({
		column: columns,
		cellHeight,
		margin,
		float: true,
		mode: 'float',
		animate: true,
		disableDrag: !editable,
		disableResize: !editable,
		removable: false,
	}, el)
}

/**
 * Read the geometry GridStack reports for a changed set of items into a plain
 * map keyed by node id.
 *
 * @param {Array<{id: (string|number), x: number, y: number, w: number, h: number}>} items
 *   The items GridStack passes to its `change` handler.
 * @return {Map<string, {gridX: number, gridY: number, gridWidth: number, gridHeight: number}>}
 */
export function readGridGeometry(items) {
	const map = new Map()
	for (const it of items || []) {
		map.set(String(it.id), { gridX: it.x, gridY: it.y, gridWidth: it.w, gridHeight: it.h })
	}
	return map
}

/**
 * Where the items under a growing cell go so they keep their order: every item
 * the growth would overlap moves down by the growth, and so does every item
 * that move would overlap in turn. Items beside the cell stay put.
 *
 * GridStack resolves the same collision itself, but not in order: when
 * pipelinq's size-to-content banner grew from two rows to three, the
 * full-width card under the stat tiles landed below the lists.
 *
 * @spec openspec/specs/dashboard-grid/spec.md#requirement-a-growing-cell-keeps-the-order-of-the-cards-under-it
 * The growing item is never among the items it moves, also when `nodes`
 * holds another reference to it (a proxy of the same node, matched by `el`).
 *
 * @param {Array<{x: number, y: number, w: number, h: number, el: (HTMLElement|undefined)}>} nodes The grid's items (the growing one among them).
 * @param {{x: number, y: number, w: number, h: number, el: (HTMLElement|undefined)}} node The growing item.
 * @param {number} h Its new height, in grid rows.
 * @return {Array<{node: object, y: number}>} The items to move and their new row, bottom-most first.
 */
export function planGrowth(nodes, node, h) {
	const delta = h - node.h
	if (!(delta > 0)) {
		return []
	}
	const moved = new Map()
	const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
	const queue = [{ x: node.x, y: node.y, w: node.w, h }]
	while (queue.length > 0) {
		const rect = queue.shift()
		for (const other of nodes) {
			const self = other === node || (node.el && other.el === node.el)
			if (self || moved.has(other) || !overlaps(rect, other)) {
				continue
			}
			const next = { x: other.x, y: other.y + delta, w: other.w, h: other.h }
			moved.set(other, next.y)
			queue.push(next)
		}
	}
	return [...moved.entries()]
		.map(([item, y]) => ({ node: item, y }))
		.sort((a, b) => b.y - a.y)
}

/**
 * Where the `clear` items of a layout go: each starts below the lowest card
 * that starts on an earlier layout row, in any column, so a row of cards
 * after the tracks lines up under the taller track instead of rising under
 * the shorter one (DqMijnWerk, DqMijnTeam). A clear item moved earlier counts
 * for a later clear row.
 *
 * @spec openspec/specs/dashboard-grid/spec.md
 * @param {Array<{x: number, y: number, w: number, h: number, row: number, clear: boolean}>} nodes The grid's items, each with its layout row (`row`) and whether it clears (`clear`).
 * @return {Array<{node: object, y: number}>} The clear items to move and their new row, top first.
 */
export function planClearRows(nodes) {
	const placed = new Map()
	const bottomOf = (n) => (placed.has(n) ? placed.get(n) : n.y) + n.h
	const plan = []
	const clears = nodes.filter((n) => n.clear).sort((a, b) => a.row - b.row)
	for (const item of clears) {
		const above = nodes.filter((n) => n.row < item.row)
		if (above.length === 0) {
			continue
		}
		const y = Math.max(...above.map(bottomOf))
		placed.set(item, y)
		if (y !== item.y) {
			plan.push({ node: item, y })
		}
	}
	return plan
}

/**
 * Where every card of a layout goes so the authored row order holds with the
 * heights the cards have now: in row order (then column), each card starts on
 * its layout row, or under the cards placed before it in its columns when
 * those reach lower. A card's own height is kept. On a page whose cards stand
 * where they belong this plans nothing; it repairs the order GridStack's
 * collision pushes leave when cards grow, shrink, leave or come back in one
 * go (dossiq's supervision plan on a year change drew its schedule above the
 * forecast).
 *
 * @spec openspec/specs/dashboard-grid/spec.md#requirement-the-cards-keep-their-row-order-after-a-change
 * On a packing grid (`pack`, GridStack `float: false`) a card does not wait
 * for its layout row: it goes right under the cards placed before it, so a
 * card that shrank to its content, or one that is not shown, leaves no band
 * (the contact centre dashboard, PqDashboard). The order still holds.
 *
 * @param {Array<{x: number, y: number, w: number, h: number, row: number}>} nodes The grid's cards, each with its layout row in grid rows (`row`).
 * @param {number} columns The grid's column count.
 * @param {{pack?: boolean}} [options] `pack`: close the gaps above the cards instead of keeping their layout rows.
 * @return {{down: Array<{node: object, y: number}>, up: Array<{node: object, y: number}>}} The moves: down bottom-most first, then up top-most first.
 */
export function planRowOrder(nodes, columns, options = {}) {
	const pack = Boolean(options && options.pack)
	const skyline = new Array(Math.max(1, columns)).fill(0)
	const down = []
	const up = []
	const ordered = [...nodes].sort((a, b) => (a.row - b.row) || (a.x - b.x))
	for (const n of ordered) {
		const from = Math.max(0, n.x)
		const to = Math.min(skyline.length, n.x + n.w)
		let y = pack ? 0 : Math.max(0, n.row)
		for (let c = from; c < to; c++) {
			y = Math.max(y, skyline[c])
		}
		for (let c = from; c < to; c++) {
			skyline[c] = y + n.h
		}
		if (y > n.y) {
			down.push({ node: n, y })
		} else if (y < n.y) {
			up.push({ node: n, y })
		}
	}
	down.sort((a, b) => b.y - a.y)
	up.sort((a, b) => a.y - b.y)
	return { down, up }
}

/**
 * The height each `sameHeight` card of a layout row stretches to: the
 * tallest card on its row, for every shorter card there. A card alone on its
 * row, and the tallest card itself, keep their own height (null), so the
 * tallest still follows its content.
 *
 * @spec openspec/specs/dashboard-grid/spec.md
 * @param {Array<{row: number, height: number}>} cards The cards, each with its layout row and its content height in pixels.
 * @return {Array<number|null>} Per card, the height to stretch to, or null.
 */
export function planSameHeights(cards) {
	const tallest = new Map()
	for (const card of cards) {
		tallest.set(card.row, Math.max(tallest.get(card.row) ?? 0, card.height))
	}
	return cards.map((card) => {
		const height = tallest.get(card.row)
		return card.height < height ? height : null
	})
}
