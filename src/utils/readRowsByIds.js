/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * readRowsByIds: read several objects of one register/schema in one list
 * request (`_ids`), for callers that resolve a set of reference ids at once
 * (a chart's group keys). A chart grouped by status read each status object
 * on its own: seven requests where one does.
 *
 * @module utils/readRowsByIds
 */

import axios from '@nextcloud/axios'
import { generateUrl } from '@nextcloud/router'

/** Most ids one request names. */
const CHUNK = 100

/**
 * The id a row answers to.
 *
 * @param {object} row An object row.
 * @return {string|null} The id, or null.
 */
function idOf(row) {
	if (!row || typeof row !== 'object') {
		return null
	}
	const id = row.id ?? row.uuid ?? (row['@self'] && row['@self'].id)
	return id === undefined || id === null || id === '' ? null : String(id)
}

/**
 * Read the objects with these ids, one request per hundred ids. Fails soft:
 * an id the answer lacks (or a failed request) is simply not in the map, so
 * the caller falls back to its own read of that one object.
 *
 * @param {string} register The register (slug or id).
 * @param {string} schema The schema (slug or id).
 * @param {Array<string|number>} ids The ids; empty ones are dropped. Fewer than two read nothing.
 * @return {Promise<Map<string, object>>} The rows by id.
 */
export async function readRowsByIds(register, schema, ids) {
	const rows = new Map()
	const distinct = [...new Set((ids || []).filter((id) => id !== null && id !== undefined && id !== '').map(String))]
	if (!register || !schema || distinct.length < 2) {
		return rows
	}
	const url = generateUrl('/apps/openregister/api/objects/{register}/{schema}', { register, schema })
	const chunks = []
	for (let i = 0; i < distinct.length; i += CHUNK) {
		chunks.push(distinct.slice(i, i + CHUNK))
	}
	await Promise.all(chunks.map(async (chunk) => {
		try {
			const res = await axios.get(url, { params: { _ids: chunk.join(','), _limit: chunk.length } })
			const data = res && res.data
			const list = Array.isArray(data) ? data : (data && Array.isArray(data.results) ? data.results : [])
			const wanted = new Set(chunk)
			for (const row of list) {
				const id = idOf(row)
				if (id !== null && wanted.has(id)) {
					rows.set(id, row)
				}
			}
		} catch {
			// The caller reads these one by one.
		}
	}))
	return rows
}
