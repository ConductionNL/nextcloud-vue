/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * rowAggregate: one row's figure over its related OpenRegister objects, as
 * a table's `aggregate` column and a record list's `aggregates` read it.
 * `op: "count"` asks one row (`_limit=1`) and keeps the total OpenRegister
 * counts beside it (`_limit=0` means every row in OpenRegister, so it would
 * read and serialise all related objects only to count them); `op: "max"` asks for the one
 * object with the highest `field` (`_limit=1`, sorted descending) and keeps
 * that value, null when there is none; `op: "list"` keeps the `field` of every
 * related object, in `sort` order, joined by `separator` (a case type's
 * steps, "Received, Check, Decision"), null when there is none.
 *
 * @module utils/rowAggregate
 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-row-can-carry-a-figure-over-its-related-objects
 */

import axios from '@nextcloud/axios'
import { generateUrl } from '@nextcloud/router'
import { countFilterParams } from './fetchFilterCounts.js'
import { readPath } from './readPath.js'

/**
 * Whether an aggregate declaration can be asked.
 *
 * @param {object} agg The declaration `{ register, schema, op, field?, where? }`.
 * @return {boolean} True for a count, or a max that names its field.
 */
export function isRowAggregate(agg) {
	return Boolean(agg && agg.register && agg.schema && (agg.op === 'count' || ((agg.op === 'max' || agg.op === 'list') && agg.field)))
}

/** How many related objects a `list` aggregate reads when it sets no `limit`. */
export const LIST_AGGREGATE_LIMIT = 500

/**
 * The related objects' `field` values of a `list` aggregate as one line: in
 * `sort` order (numbers as numbers), empty values left out, joined by
 * `separator` (default ", "). Null when nothing is left.
 *
 * @param {object} agg The declaration `{ field, sort?, separator? }`.
 * @param {Array<object>} objects The related objects.
 * @return {string|null} The line, or null when there is nothing to show.
 * @spec openspec/specs/index-page/spec.md#requirement-a-column-aggregate-can-list-the-related-records
 */
export function listLine(agg, objects) {
	const sorted = [...(Array.isArray(objects) ? objects : [])]
	if (agg.sort) {
		sorted.sort((left, right) => {
			const a = readPath(left, agg.sort)
			const b = readPath(right, agg.sort)
			const bothNumbers = Number.isFinite(Number(a)) && Number.isFinite(Number(b)) && a !== '' && b !== '' && a !== null && b !== null
			return bothNumbers ? Number(a) - Number(b) : String(a ?? '').localeCompare(String(b ?? ''))
		})
	}
	const values = sorted
		.map((object) => readPath(object, agg.field))
		.filter((value) => value !== undefined && value !== null && String(value) !== '')
		.map(String)
	if (values.length === 0) {
		return null
	}
	return values.join(typeof agg.separator === 'string' ? agg.separator : ', ')
}

/**
 * The list request params of a `list` aggregate: its filter, its limit and,
 * when it names one, its sort field ascending.
 *
 * @param {object} agg The declaration.
 * @param {object} filter The resolved filter.
 * @return {object} The query params.
 */
function listParams(agg, filter) {
	const params = { ...filter, _limit: Number(agg.limit) > 0 ? Number(agg.limit) : LIST_AGGREGATE_LIMIT }
	if (agg.sort) {
		params[`_order[${agg.sort}]`] = 'asc'
	}
	return params
}

/**
 * Ask OpenRegister for a `list` aggregate over many rows.
 *
 * When the `where` links the related objects to the row through exactly one
 * `"@self.<path>"` key, every row is asked in ONE list request: that key
 * carries the rows' values as a list, and the answer is split back per row
 * on the same key. Otherwise each row is asked on its own.
 *
 * @param {object} agg The declaration.
 * @param {Array<object>} rows The rows.
 * @param {(row: object, path: string) => unknown} readValue How a path is read off a row.
 * @return {Promise<Array<{value: string|null}|{error: unknown}>>} One outcome per row, in order.
 * @spec openspec/specs/index-page/spec.md#requirement-a-column-aggregate-can-list-the-related-records
 */
async function fetchRowLists(agg, rows, readValue) {
	const url = generateUrl(`/apps/openregister/api/objects/${agg.register}/${agg.schema}`)
	const one = (row) => axios.get(url, { params: listParams(agg, resolveRowWhere(agg.where, row, readValue)) })
		.then((res) => ({ value: listLine(agg, res && res.data && res.data.results) }), (error) => ({ error }))
	const links = Object.entries(agg.where || {}).filter(([, value]) => typeof value === 'string' && value.startsWith('@self.'))
	if (links.length !== 1 || rows.length < 2) {
		return Promise.all(rows.map(one))
	}
	const [linkKey, linkPath] = links[0]
	const rowValue = (row) => {
		const value = readValue(row, linkPath.slice('@self.'.length))
		return value === undefined || value === null || value === '' ? null : String(value)
	}
	const values = [...new Set(rows.map(rowValue).filter((value) => value !== null))]
	if (values.length === 0) {
		return rows.map(() => ({ value: null }))
	}
	const fixed = Object.fromEntries(Object.entries(agg.where).filter(([key]) => key !== linkKey))
	let objects
	try {
		const res = await axios.get(url, { params: listParams(agg, { ...fixed, [linkKey]: values }) })
		objects = res && res.data && Array.isArray(res.data.results) ? res.data.results : []
	} catch (error) {
		return rows.map(() => ({ error }))
	}
	const byValue = new Map()
	for (const object of objects) {
		const key = String(readPath(object, linkKey) ?? '')
		if (!byValue.has(key)) {
			byValue.set(key, [])
		}
		byValue.get(key).push(object)
	}
	return rows.map((row) => {
		const value = rowValue(row)
		return { value: value === null ? null : listLine(agg, byValue.get(value) || []) }
	})
}

/**
 * One row's figures in a map of rows, created on first use. Rows live in a
 * Map and figures in a prototype-less object, so a row id or figure key such
 * as `__proto__` stays an ordinary key.
 *
 * @param {Map<string, object>} rows The figures by row id.
 * @param {string|number} rowId The row id (read as a string).
 * @return {object} The row's figures, by key.
 */
export function cellsOf(rows, rowId) {
	const key = String(rowId)
	let cells = rows.get(key)
	if (!cells) {
		cells = Object.create(null)
		rows.set(key, cells)
	}
	return cells
}

/**
 * Fill an aggregate's `where` for one row: a string `"@self.<path>"` reads
 * that path of the row, everything else is passed through.
 *
 * @param {object} where The `where` map (may be undefined).
 * @param {object} row The row.
 * @param {Function} [readValue] How a path is read off the row; `readPath` by default.
 * @return {object} The filter map.
 */
export function resolveRowWhere(where, row, readValue = readPath) {
	const out = {}
	for (const [key, value] of Object.entries(where || {})) {
		out[key] = typeof value === 'string' && value.startsWith('@self.') ? readValue(row, value.slice('@self.'.length)) : value
	}
	return out
}

/**
 * Ask OpenRegister for one row's aggregate.
 *
 * @param {object} agg The declaration.
 * @param {object} row The row.
 * @param {Function} [readValue] How a path is read off the row.
 * @return {Promise<number|unknown|null>} The count, the highest value, or null when there is none.
 */
export async function fetchRowAggregate(agg, row, readValue = readPath) {
	const where = resolveRowWhere(agg.where, row, readValue)
	const isMax = agg.op === 'max'
	const params = isMax
		? { ...where, _limit: 1, [`_order[${agg.field}]`]: 'desc' }
		: { ...where, _limit: 1 }
	const res = await axios.get(generateUrl(`/apps/openregister/api/objects/${agg.register}/${agg.schema}`), { params })
	const data = res && res.data
	if (isMax) {
		const first = data && Array.isArray(data.results) ? data.results[0] : undefined
		const top = first === undefined ? undefined : readPath(first, agg.field)
		return top === undefined || top === '' ? null : top
	}
	return (data && (data.total ?? (Array.isArray(data.results) ? data.results.length : undefined))) ?? 0
}

/**
 * Whether a resolved filter still holds a token (`@me`, `@today`): the list
 * endpoint resolves those itself, so such a row is asked on its own.
 *
 * @param {object} filter The resolved filter.
 * @return {boolean}
 */
function holdsToken(filter) {
	return Object.values(filter).some((value) => (typeof value === 'string' && value.charAt(0) === '@')
		|| (value && typeof value === 'object' && !Array.isArray(value) && holdsToken(value)))
}

/** How long a prefetched grouped count waits for its table, in ms. */
const PREFETCH_TTL_MS = 30000

/** Grouped counts asked ahead of their table, by request key. */
const prefetchedCounts = new Map()

/**
 * The link of a `count` aggregate that can be answered for all rows at once:
 * exactly one `"@self.<path>"` key in `where`, and no token in the rest.
 *
 * @param {object} agg The declaration.
 * @return {{linkKey: string, linkPath: string, fixed: object}|null} The link, or null.
 */
function groupableLink(agg) {
	if (!agg || agg.op !== 'count' || !agg.register || !agg.schema) {
		return null
	}
	const links = Object.entries(agg.where || {}).filter(([, value]) => typeof value === 'string' && value.startsWith('@self.'))
	if (links.length !== 1) {
		return null
	}
	const [linkKey, linkValue] = links[0]
	const fixed = Object.fromEntries(Object.entries(agg.where).filter(([key]) => key !== linkKey))
	if (holdsToken(fixed)) {
		return null
	}
	return { linkKey, linkPath: linkValue.slice('@self.'.length), fixed }
}

/**
 * The cache key of a grouped count.
 *
 * @param {object} agg The declaration.
 * @param {object} link Its link (see groupableLink).
 * @return {string} The key.
 */
function groupedKey(agg, link) {
	return JSON.stringify([agg.register, agg.schema, link.linkKey, countFilterParams(link.fixed)])
}

/**
 * Count the related objects per value of the link key in ONE list request: a
 * terms facet on that key, `_limit=1` (OpenRegister reads 0 as every row). Null when the answer is not complete
 * (a bucket left out, or the buckets do not add up to the total), so the
 * caller asks per row instead.
 *
 * @param {object} agg The declaration.
 * @param {object} link Its link.
 * @return {Promise<Map<string, number>|null>} The count per link value.
 */
async function fetchGroupedCount(agg, link) {
	const params = { ...countFilterParams(link.fixed), _limit: 1, [`_facets[${link.linkKey}][type]`]: 'terms' }
	const res = await axios.get(generateUrl(`/apps/openregister/api/objects/${agg.register}/${agg.schema}`), { params })
	const body = (res && res.data) || {}
	const facet = body.facets && body.facets[link.linkKey]
	const data = facet && facet.data
	const buckets = data && Array.isArray(data.buckets) ? data.buckets : null
	if (!buckets || typeof body.total !== 'number' || data.total_count !== buckets.length) {
		return null
	}
	const missing = data.missing && typeof data.missing.count === 'number' ? data.missing.count : 0
	const byValue = new Map()
	let sum = missing
	for (const bucket of buckets) {
		if (!bucket || typeof bucket.count !== 'number') {
			return null
		}
		byValue.set(String(bucket.value), bucket.count)
		sum += bucket.count
	}
	return sum === body.total ? byValue : null
}

/**
 * Start a `count` aggregate's grouped read before the rows are there, so it
 * runs beside the list request instead of after it. The next
 * `fetchRowAggregates` for the same declaration takes the answer once; a
 * declaration that cannot be grouped is ignored.
 *
 * @param {object} agg The declaration.
 * @return {boolean} True when a read was started.
 * @spec openspec/changes/row-count-beside-the-list/specs/index-page/spec.md#requirement-a-row-count-column-is-read-beside-the-list
 */
export function prefetchRowCounts(agg) {
	const link = groupableLink(agg)
	if (!link) {
		return false
	}
	prefetchedCounts.set(groupedKey(agg, link), {
		at: Date.now(),
		promise: fetchGroupedCount(agg, link).catch(() => null),
	})
	return true
}

/**
 * Take a prefetched grouped count for this declaration, once.
 *
 * @param {object} agg The declaration.
 * @param {object} link Its link.
 * @return {Promise<Map<string, number>|null>|null} The pending answer, or null.
 */
function takePrefetched(agg, link) {
	const key = groupedKey(agg, link)
	const entry = prefetchedCounts.get(key)
	if (!entry) {
		return null
	}
	prefetchedCounts.delete(key)
	return Date.now() - entry.at <= PREFETCH_TTL_MS ? entry.promise : null
}

/**
 * Ask OpenRegister for one aggregate over many rows.
 *
 * A `count` goes out as ONE request to the batch count endpoint
 * (`POST /api/objects/counts`), one entry per distinct row filter, instead of
 * one list request per row: a table of 20 clients with an "open tickets"
 * column asked 20 times. When the endpoint fails or is not there, each row is
 * asked on its own as before. A `max`, and a row whose filter still holds a
 * token, is asked per row.
 *
 * @param {object} agg The declaration.
 * @param {Array<object>} rows The rows.
 * @param {Function} [readValue] How a path is read off a row.
 * @return {Promise<Array<{value: unknown}|{error: unknown}>>} One outcome per row, in order.
 * @spec openspec/specs/record-list/spec.md#requirement-a-record-list-row-can-carry-a-figure-over-its-related-objects
 */
export async function fetchRowAggregates(agg, rows, readValue = readPath) {
	const list = Array.isArray(rows) ? rows : []
	if (agg.op === 'list') {
		return fetchRowLists(agg, list, readValue)
	}
	const one = (row) => fetchRowAggregate(agg, row, readValue).then((value) => ({ value }), (error) => ({ error }))
	const link = agg.op === 'count' ? groupableLink(agg) : null
	const pending = link ? takePrefetched(agg, link) : null
	const grouped = pending ? await pending : null
	if (grouped) {
		return Promise.all(list.map((row) => {
			const value = readValue(row, link.linkPath)
			if (value === undefined || value === null || value === '') {
				return one(row)
			}
			return { value: grouped.get(String(value)) ?? 0 }
		}))
	}
	if (agg.op !== 'count' || list.length < 2) {
		return Promise.all(list.map(one))
	}
	const filters = list.map((row) => resolveRowWhere(agg.where, row, readValue))
	const batched = []
	const slotOf = new Map()
	const slots = filters.map((filter) => {
		if (holdsToken(filter)) {
			return -1
		}
		const params = countFilterParams(filter)
		const key = JSON.stringify(params)
		if (!slotOf.has(key)) {
			slotOf.set(key, batched.length)
			batched.push({ register: agg.register, schema: agg.schema, filter: params })
		}
		return slotOf.get(key)
	})
	let counts = null
	if (batched.length > 1) {
		try {
			const res = await axios.post(generateUrl('/apps/openregister/api/objects/counts'), { counts: batched })
			const results = res && res.data && res.data.results
			if (Array.isArray(results) && results.length === batched.length) {
				counts = results.map((result) => (result && typeof result.count === 'number' ? result.count : null))
			}
		} catch {
			counts = null
		}
	}
	return Promise.all(list.map((row, index) => {
		const slot = slots[index]
		if (counts === null || slot < 0) {
			return one(row)
		}
		return counts[slot] === null ? { error: new Error('count withheld or unknown') } : { value: counts[slot] }
	}))
}
