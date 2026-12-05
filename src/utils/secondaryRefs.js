/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The records a table column's secondary line reads (`secondaryRefs`): each
 * alias names a row field holding a reference, and the register and schema it
 * points into. Every referenced record is read once, however many rows point
 * at it, and may carry counts of the records that point at it in turn
 * (`counts`, each an OpenRegister count aggregate whose `where` reads the
 * referenced record through `@self.<path>`).
 *
 * `{ segment: { field: 'segmentId', register: 'pipelinq', schema: 'segment' },
 *    list: { field: 'listId', register: 'pipelinq', schema: 'mailingList',
 *            counts: { subscribers: { register: 'pipelinq', schema: 'subscription',
 *                                     where: { listId: '@self.id' } } } } }`
 *
 * An alias with `self: true` names the row itself, so its `counts` count what
 * points at the row, in one batched request for all rows and with no read of
 * the row (DqCaseTypes: "Meegeleverd · Omgevingsvergunning · 19 lopende zaken"):
 *
 * `{ own: { self: true, counts: { openCases: { register: 'dossiq', schema: 'case',
 *                                             where: { caseType: '@self.id', isFinalStatus: false } } } } }`
 *
 * @spec openspec/changes/secondary-line-from-references/specs/data-table/spec.md
 */

import axios from '@nextcloud/axios'
import { generateUrl } from '@nextcloud/router'
import { readPath } from './readPath.js'
import { fetchRowAggregate, fetchRowAggregates } from './rowAggregate.js'

/**
 * The row's own id, for an alias with `self: true`: `id`, else `@self.id`.
 *
 * @param {object} row The row.
 * @param {Function} [readValue] How a path is read off the row.
 * @return {string} The id, or '' when the row has none.
 */
function ownIdOf(row, readValue = readPath) {
	for (const path of ['id', '@self.id']) {
		const value = row ? readValue(row, path) : undefined
		if (value !== null && value !== undefined && value !== '' && typeof value !== 'object') {
			return String(value)
		}
	}
	return ''
}

/**
 * The counts of an alias with `self: true`, one batch per count over all rows.
 *
 * @param {object} spec The alias's declaration.
 * @param {Array<object>} rows The rows.
 * @param {Function} readValue How a path is read off a row.
 * @return {Promise<object>} `{ [rowId]: { [as]: count } }`; a count that cannot be read is left out.
 */
async function countOnTheRows(spec, rows, readValue) {
	const out = {}
	const list = (rows || []).filter((row) => ownIdOf(row, readValue) !== '')
	for (const row of list) {
		out[ownIdOf(row, readValue)] = {}
	}
	const counts = spec.counts && typeof spec.counts === 'object' ? Object.entries(spec.counts) : []
	await Promise.all(counts.map(async ([as, agg]) => {
		if (!agg || !agg.register || !agg.schema) {
			return
		}
		const outcomes = await fetchRowAggregates({ op: 'count', ...agg }, list, readValue)
		outcomes.forEach((outcome, index) => {
			if (outcome && 'value' in outcome) {
				out[ownIdOf(list[index], readValue)][as] = outcome.value
			}
		})
	}))
	return out
}

/**
 * The reference a row holds for one alias, as a string; '' when it holds none.
 *
 * @param {object} row The row.
 * @param {object} spec The alias's declaration.
 * @param {Function} [readValue] How a path is read off the row.
 * @return {string} The id.
 */
export function refIdOf(row, spec, readValue = readPath) {
	const value = spec && typeof spec.field === 'string' ? readValue(row, spec.field) : undefined
	return value === null || value === undefined || typeof value === 'object' ? '' : String(value)
}

/**
 * Read one referenced record and its counts. Null when the record cannot be
 * read; a count that cannot be read is left out.
 *
 * @param {object} spec The alias's declaration.
 * @param {string} id The referenced id.
 * @return {Promise<object|null>} The record, with its counts as fields.
 */
async function readReferenced(spec, id) {
	let record
	try {
		const res = await axios.get(generateUrl(`/apps/openregister/api/objects/${spec.register}/${spec.schema}/${encodeURIComponent(id)}`))
		record = res && res.data && typeof res.data === 'object' ? { ...res.data } : null
	} catch {
		return null
	}
	if (record === null) {
		return null
	}
	const counts = spec.counts && typeof spec.counts === 'object' ? Object.entries(spec.counts) : []
	await Promise.all(counts.map(async ([as, agg]) => {
		try {
			record[as] = await fetchRowAggregate({ op: 'count', ...agg }, record)
		} catch {
			// The count stays absent, so a template that needs it is not drawn.
		}
	}))
	return record
}

/**
 * Read every record the rows reference through `refs`, once per id.
 *
 * @param {object} refs The column's `secondaryRefs`.
 * @param {Array<object>} rows The rows.
 * @param {Function} [readValue] How a path is read off a row.
 * @return {Promise<object>} `{ [alias]: { [id]: record } }`; an unreadable id is absent.
 */
export async function loadSecondaryRefs(refs, rows, readValue = readPath) {
	const out = {}
	const jobs = []
	for (const [alias, spec] of Object.entries(refs || {})) {
		out[alias] = {}
		if (spec && spec.self === true) {
			jobs.push(countOnTheRows(spec, rows, readValue).then((counted) => {
				out[alias] = counted
			}))
			continue
		}
		if (!spec || !spec.register || !spec.schema || !spec.field) {
			continue
		}
		const ids = [...new Set((rows || []).map((row) => refIdOf(row, spec, readValue)).filter((id) => id !== ''))]
		for (const id of ids) {
			jobs.push(readReferenced(spec, id).then((record) => {
				if (record !== null) {
					out[alias][id] = record
				}
			}))
		}
	}
	await Promise.all(jobs)
	return out
}

/**
 * The row with its referenced records laid over it under their aliases, for
 * filling a secondary-line template.
 *
 * @param {object} row The row.
 * @param {object} refs The column's `secondaryRefs`.
 * @param {object} loaded What `loadSecondaryRefs` answered.
 * @param {Function} [readValue] How a path is read off the row.
 * @return {object} The row and its references.
 */
export function rowWithRefs(row, refs, loaded, readValue = readPath) {
	const out = { ...row }
	for (const [alias, spec] of Object.entries(refs || {})) {
		const id = spec && spec.self === true ? ownIdOf(row, readValue) : refIdOf(row, spec, readValue)
		out[alias] = id !== '' && loaded && loaded[alias] ? loaded[alias][id] : undefined
	}
	return out
}
