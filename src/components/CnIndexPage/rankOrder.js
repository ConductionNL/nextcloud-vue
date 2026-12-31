/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A row order held on the records themselves, in a rank field.
 *
 * Unlike manualOrder (one person's order, kept beside the records), a rank is
 * a property of each record and is the same for the whole team, as a project
 * backlog is. A move writes as few ranks as it can: the moved record gets a
 * number between its new neighbours, and only when there is no such number
 * (equal or missing neighbours) is the run around it renumbered.
 *
 * @spec openspec/changes/index-rank-field/specs/index-page/spec.md
 * @module components/CnIndexPage/rankOrder
 */

import { rowIdOf } from './splitView.js'

/**
 * The numeric rank of a row, or null when it has none.
 *
 * @param {object} row The record.
 * @param {string} field The rank field.
 * @return {number|null} The rank.
 */
export function rankOf(row, field) {
	const value = row ? row[field] : undefined
	if (value === null || value === undefined || value === '') {
		return null
	}
	const n = Number(value)
	return Number.isFinite(n) ? n : null
}

/**
 * Rows ascending by rank. Rows without a rank follow the ranked ones in their loaded order.
 *
 * @param {Array<object>} rows The rows as loaded.
 * @param {string} field The rank field.
 * @return {Array<object>} A new array in rank order.
 */
export function sortByRank(rows, field) {
	const list = Array.isArray(rows) ? rows : []
	return list
		.map((row, index) => ({ row, index, rank: rankOf(row, field) }))
		.sort((a, b) => {
			if (a.rank === null || b.rank === null) {
				return a.rank === b.rank ? a.index - b.index : (a.rank === null ? 1 : -1)
			}
			return a.rank - b.rank || a.index - b.index
		})
		.map((entry) => entry.row)
}

/**
 * The ranks to write after a row was moved.
 *
 * @param {Array<object>} rows The rows in their order before the move.
 * @param {string} id The id of the row moved.
 * @param {number} toIndex The index it should end at.
 * @param {string} field The rank field.
 * @param {string} [rowKey] The key field of a row.
 * @return {Object<string, number>} Id to new rank, only for rows whose rank changes. Empty when nothing moves.
 */
export function ranksAfterMove(rows, id, toIndex, field, rowKey = 'id') {
	const list = Array.isArray(rows) ? rows : []
	const from = list.findIndex((row) => rowIdOf(row, rowKey) === String(id))
	if (from === -1 || toIndex === from || toIndex < 0 || toIndex >= list.length) {
		return {}
	}
	const next = [...list]
	next.splice(toIndex, 0, next.splice(from, 1)[0])

	const before = toIndex > 0 ? rankOf(next[toIndex - 1], field) : null
	const after = toIndex < next.length - 1 ? rankOf(next[toIndex + 1], field) : null
	let rank = null
	if (before !== null && after !== null) {
		rank = before < after ? (before + after) / 2 : null
	} else if (before !== null) {
		rank = toIndex === next.length - 1 ? before + 1 : null
	} else if (after !== null) {
		rank = toIndex === 0 ? after - 1 : null
	}
	if (rank !== null && Number.isFinite(rank)) {
		return { [String(id)]: rank }
	}

	// No number fits between the neighbours: renumber the run 1..n, saving only what changes.
	const changes = {}
	next.forEach((row, index) => {
		const wanted = index + 1
		if (rankOf(row, field) !== wanted) {
			changes[rowIdOf(row, rowKey)] = wanted
		}
	})
	return changes
}
