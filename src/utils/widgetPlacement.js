/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Where a card from `CnWidgetPicker` lands on a `CnDashboardGrid`: the first
 * free spot, the top, the bottom, the cell under the pointer, and the Add at…
 * menu that names them (shared-widget-gallery REQ-SWG-004, REQ-SWG-007,
 * REQ-SWG-008; generalised from launchpad's dropSpot and addAtChoices).
 * Pure functions over the host's placements, so the picker, the drop outline
 * and the host agree on one spot.
 *
 * Coordinates are grid cells, 0-based (`x` column, `y` row) as placements
 * store them (`gridX`, `gridY`, `gridWidth`, `gridHeight`); a person reads
 * them 1-based.
 *
 * @spec openspec/changes/shared-widget-gallery/specs/widget-picker/spec.md#requirement-add-at-places-a-card-without-a-mouse-req-swg-008
 */

import { translate as t } from '@nextcloud/l10n'

/** The row height of a `CnDashboardGrid` that declares none (its `cellHeight` default). */
export const DEFAULT_ROW_HEIGHT = 80

/**
 * A whole column count of at least 1; 12 when unset.
 *
 * @param {number} columns The grid's column count.
 * @return {number}
 */
function columnCount(columns) {
	return Math.max(1, Math.round(Number(columns)) || 12)
}

/**
 * A placement as a rectangle of cells.
 *
 * @param {object} placement A placement (`gridX`, `gridY`, `gridWidth`, `gridHeight`).
 * @return {{id: (string|number), x: number, y: number, w: number, h: number}}
 */
function rectOf(placement) {
	return {
		id: placement.id,
		x: Number(placement.gridX) || 0,
		y: Number(placement.gridY) || 0,
		w: Math.max(1, Number(placement.gridWidth) || 1),
		h: Math.max(1, Number(placement.gridHeight) || 1),
	}
}

/**
 * The placements that take part in the grid's layout: visible and top level.
 *
 * @param {Array<object>} placements The host's placements.
 * @return {Array<{id: (string|number), x: number, y: number, w: number, h: number}>}
 */
function laidOut(placements) {
	return (Array.isArray(placements) ? placements : [])
		.filter((p) => p && p.isVisible !== 0 && p.isVisible !== false && !p.parentId && !p.parentPlacementId)
		.map(rectOf)
}

/**
 * Whether two rectangles share a cell.
 *
 * @param {{x: number, y: number, w: number, h: number}} a One rectangle.
 * @param {{x: number, y: number, w: number, h: number}} b The other.
 * @return {boolean}
 */
export function intersects(a, b) {
	return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
}

/**
 * A size kept inside the columns.
 *
 * @param {{w: number, h: number}} size The card's size in cells.
 * @param {number} cols The column count.
 * @return {{w: number, h: number}}
 */
function fit(size, cols) {
	return {
		w: Math.min(Math.max(1, Number(size && size.w) || 1), cols),
		h: Math.max(1, Number(size && size.h) || 1),
	}
}

/**
 * Whether a widget at `spot` would take cells another widget holds.
 *
 * @param {{x: number, y: number, w: number, h: number}} spot The spot.
 * @param {Array<object>} placements The host's placements.
 * @return {boolean}
 */
export function isTaken(spot, placements) {
	return laidOut(placements).some((rect) => intersects(rect, spot))
}

/**
 * The first free spot for `size`: rows from the top, columns from the left,
 * where the card fits without covering another widget (REQ-SWG-004).
 *
 * @param {{w: number, h: number}} size The card's size in cells.
 * @param {Array<object>} placements The host's placements.
 * @param {number} columns The grid's column count.
 * @return {{x: number, y: number, w: number, h: number}}
 */
export function firstFreeSpot(size, placements, columns) {
	const cols = columnCount(columns)
	const { w, h } = fit(size, cols)
	const rects = laidOut(placements)
	const bottom = rects.reduce((max, r) => Math.max(max, r.y + r.h), 0)
	for (let y = 0; y <= bottom; y++) {
		for (let x = 0; x + w <= cols; x++) {
			const spot = { x, y, w, h }
			if (!rects.some((rect) => intersects(rect, spot))) {
				return spot
			}
		}
	}
	return { x: 0, y: bottom, w, h }
}

/**
 * The top spot: the first column of the first row; the page shifts down.
 *
 * @param {{w: number, h: number}} size The card's size in cells.
 * @param {number} columns The grid's column count.
 * @return {{x: number, y: number, w: number, h: number}}
 */
export function topSpot(size, columns) {
	const { w, h } = fit(size, columnCount(columns))
	return { x: 0, y: 0, w, h }
}

/**
 * The bottom spot: the first column under the lowest widget, and the widget
 * it comes after (lowest bottom edge, rightmost on a tie).
 *
 * @param {{w: number, h: number}} size The card's size in cells.
 * @param {Array<object>} placements The host's placements.
 * @param {number} columns The grid's column count.
 * @return {{x: number, y: number, w: number, h: number, afterId: (string|number|null)}}
 */
export function bottomSpot(size, placements, columns) {
	const { w, h } = fit(size, columnCount(columns))
	let last = null
	for (const rect of laidOut(placements)) {
		if (last === null || rect.y + rect.h > last.y + last.h || (rect.y + rect.h === last.y + last.h && rect.x > last.x)) {
			last = rect
		}
	}
	return { x: 0, y: last === null ? 0 : last.y + last.h, w, h, afterId: last === null ? null : last.id }
}

/**
 * The cell under the pointer for a card of `size`, kept inside the columns.
 *
 * @param {{clientX: number, clientY: number}} pointer The pointer.
 * @param {{left: number, top: number, width: number}} gridBox The grid's bounding box.
 * @param {number} columns The grid's column count.
 * @param {{w: number, h: number}} size The card's size in cells.
 * @param {number} [rowHeight] The grid's row height in pixels.
 * @return {{x: number, y: number}}
 */
export function cellAt(pointer, gridBox, columns, size, rowHeight = DEFAULT_ROW_HEIGHT) {
	const cols = columnCount(columns)
	const { w } = fit(size, cols)
	const rawX = Math.floor((pointer.clientX - gridBox.left) / (gridBox.width / cols))
	const rawY = Math.floor((pointer.clientY - gridBox.top) / Math.max(1, rowHeight))
	return { x: Math.min(Math.max(0, rawX), cols - w), y: Math.max(0, rawY) }
}

/**
 * Make room for a widget at `spot`: every widget in the way, and every one
 * those push into, moves down just far enough; the rest keep their place.
 *
 * @param {{x: number, y: number, w: number, h: number}} spot The spot.
 * @param {Array<object>} placements The host's placements.
 * @return {Array<{id: (string|number), gridY: number}>} The widgets that move, with their new row.
 */
export function pushedBy(spot, placements) {
	const rects = laidOut(placements).sort((a, b) => a.y - b.y || a.x - b.x)
	const settled = [{ ...spot, id: null }]
	const moved = []
	for (const rect of rects) {
		let y = rect.y
		let blocker = settled.find((s) => intersects(s, { ...rect, y }))
		while (blocker) {
			y = blocker.y + blocker.h
			blocker = settled.find((s) => intersects(s, { ...rect, y }))
		}
		settled.push({ ...rect, y })
		if (y !== rect.y) {
			moved.push({ id: rect.id, gridY: y })
		}
	}
	return moved
}

/**
 * The top spot's room: every widget moves down by the new widget's height,
 * so the order of the rows stays as it was.
 *
 * @param {{h: number}} spot The top spot.
 * @param {Array<object>} placements The host's placements.
 * @return {Array<{id: (string|number), gridY: number}>}
 */
export function shiftedDownBy(spot, placements) {
	return laidOut(placements).map((rect) => ({ id: rect.id, gridY: rect.y + Math.max(1, Number(spot.h) || 1) }))
}

/**
 * The Add at… menu of a card (REQ-SWG-008): First free spot, Top, Bottom and
 * Choose column and row, each with the spot it puts the widget on and how
 * the page makes room. The computed spots are in the labels, so a screen
 * reader reads where each one goes.
 *
 * @param {object} input The card and the grid.
 * @param {string} input.title The widget's name.
 * @param {{w: number, h: number}} input.size Its size in cells.
 * @param {Array<object>} input.placements The host's placements.
 * @param {number} input.columns The grid's column count.
 * @param {function(object): string} [input.titleOf] The name of a placed widget, for "Bottom, after <widget>".
 * @return {{heading: string, choices: Array<{id: string, label: string, spot: {x: number, y: number, w: number, h: number, makeRoom: (boolean|string)}}>}}
 */
export function addAtChoices({ title, size, placements, columns, titleOf }) {
	const free = firstFreeSpot(size, placements, columns)
	const top = topSpot(size, columns)
	const bottom = bottomSpot(size, placements, columns)
	const after = bottom.afterId === null ? null : (placements || []).find((p) => p && p.id === bottom.afterId)
	const afterName = after && typeof titleOf === 'function' ? String(titleOf(after) || '') : ''
	return {
		heading: t('nextcloud-vue', 'Add {widget} at', { widget: title }),
		choices: [
			{
				id: 'free',
				label: t('nextcloud-vue', 'First free spot: column {column}, row {row}', { column: free.x + 1, row: free.y + 1 }),
				spot: { ...free, makeRoom: false },
			},
			{
				id: 'top',
				label: t('nextcloud-vue', 'Top, the dashboard shifts down'),
				spot: { ...top, makeRoom: 'all' },
			},
			{
				id: 'bottom',
				label: afterName !== '' ? t('nextcloud-vue', 'Bottom, after {widget}', { widget: afterName }) : t('nextcloud-vue', 'Bottom'),
				spot: { x: bottom.x, y: bottom.y, w: bottom.w, h: bottom.h, makeRoom: false },
			},
			{
				id: 'choose',
				label: t('nextcloud-vue', 'Choose column and row…'),
				spot: { ...free, makeRoom: false },
			},
		],
	}
}

/**
 * The line under a drop outline: where, how large, and whether the widgets
 * below move down (REQ-SWG-007).
 *
 * @param {{x: number, y: number, w: number, h: number}} spot The spot, 0-based.
 * @param {boolean} taken Whether other widgets hold some of its cells.
 * @return {string}
 */
export function outlineLine(spot, taken) {
	const where = t('nextcloud-vue', 'Column {column}, row {row} · {width} wide, {height} high', {
		column: spot.x + 1,
		row: spot.y + 1,
		width: spot.w,
		height: spot.h,
	})
	return where + ' · ' + (taken ? t('nextcloud-vue', 'widgets below move down') : t('nextcloud-vue', 'nothing shifts'))
}
