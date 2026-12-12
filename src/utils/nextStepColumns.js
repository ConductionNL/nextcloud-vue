/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A "next step" list column (`column.nextStep`): for each row the earliest
 * open related record (a task of a lead), read in one batch through the
 * field that points back at the row, and shown as its title and date
 * ("Offerte versturen · ma 15 dec").
 *
 * @module utils/nextStepColumns
 * @spec openspec/changes/object-list-totals-next-step-links/specs/object-list/spec.md#requirement-an-object-list-column-can-show-each-rows-next-step
 */

import { formatBoardWeekday } from './boardDate.js'
import { readPath } from './readPath.js'

/**
 * The columns that declare a usable `nextStep`
 * (`{ register, schema, foreignKey, filter?, titleField?, dateField?, fallbackField? }`).
 *
 * @param {Array<object>} columns The rendered columns.
 * @return {Array<object>} The next-step columns.
 */
export function nextStepColumnsOf(columns) {
	return (Array.isArray(columns) ? columns : []).filter((col) => {
		const n = col && col.nextStep
		return typeof col?.key === 'string' && n && typeof n === 'object'
			&& ['register', 'schema', 'foreignKey'].every((key) => typeof n[key] === 'string' && n[key] !== '')
	})
}

/**
 * The id a row is pointed at by.
 *
 * @param {object} row The row.
 * @return {string} The id, or ''.
 */
export function rowRefId(row) {
	const raw = row && (row.id ?? row.uuid ?? (row['@self'] && row['@self'].id))
	return typeof raw === 'string' || typeof raw === 'number' ? String(raw) : ''
}

/**
 * The query that reads the related records of all rows at once: the
 * column's `filter`, the foreign key matching any of the ids, sorted by the
 * date field.
 *
 * @param {object} nextStep The column's `nextStep`.
 * @param {Array<string>} ids The row ids.
 * @return {object} The query params.
 */
export function nextStepParams(nextStep, ids) {
	const params = { _limit: Math.max(50, ids.length * 10) }
	const filter = nextStep.filter && typeof nextStep.filter === 'object' ? nextStep.filter : {}
	for (const [key, value] of Object.entries(filter)) {
		if (value !== '' && value !== null && value !== undefined) {
			params[key] = value
		}
	}
	params[nextStep.foreignKey] = ids
	if (typeof nextStep.dateField === 'string' && nextStep.dateField !== '') {
		params[`_order[${nextStep.dateField}]`] = 'asc'
	}
	return params
}

/**
 * Each row's next step out of the related records: per foreign key the one
 * with the earliest date; a record without a date comes after the dated ones.
 *
 * @param {Array<object>} records The related records.
 * @param {object} nextStep The column's `nextStep`.
 * @return {{[id: string]: object}} The earliest record per row id.
 */
export function earliestByRow(records, nextStep) {
	const out = {}
	const dateOf = (record) => {
		const raw = nextStep.dateField ? readPath(record, nextStep.dateField) : null
		const time = raw ? new Date(raw).getTime() : NaN
		return Number.isFinite(time) ? time : Infinity
	}
	for (const record of Array.isArray(records) ? records : []) {
		const ref = readPath(record, nextStep.foreignKey)
		const id = ref && typeof ref === 'object' ? rowRefId(ref) : (ref === null || ref === undefined ? '' : String(ref))
		if (id === '') {
			continue
		}
		if (!(id in out) || dateOf(record) < dateOf(out[id])) {
			out[id] = record
		}
	}
	return out
}

/**
 * The next step as a line: its title, then its date in the agenda's short
 * form, or the `fallbackField` (a time slot like "deze week") without one.
 *
 * @param {object|null|undefined} record The related record.
 * @param {object} nextStep The column's `nextStep`.
 * @param {Date} [now] The reference moment.
 * @return {string} The line, or '' without a record.
 */
export function nextStepLine(record, nextStep, now = new Date()) {
	if (!record) {
		return ''
	}
	const titleField = typeof nextStep.titleField === 'string' && nextStep.titleField !== '' ? nextStep.titleField : 'title'
	const title = readPath(record, titleField)
	const date = nextStep.dateField ? formatBoardWeekday(readPath(record, nextStep.dateField), now) : ''
	const fallback = nextStep.fallbackField ? readPath(record, nextStep.fallbackField) : ''
	const when = date || (typeof fallback === 'string' ? fallback : '')
	return [typeof title === 'string' ? title : '', when].filter((part) => part !== '').join(' · ')
}
