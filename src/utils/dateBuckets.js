/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * dateBuckets: rows sorted into buckets by a date field (Overdue, This week,
 * Later), for an index with `dateBuckets: { field, buckets }`. Pure: the caller
 * passes `now`, so a test never depends on the clock.
 *
 * A bucket is `{ key, label, before }`. `before` is how many days after the
 * start of today the bucket ends (exclusive): 0 is "before today", 7 is "before
 * the same day next week". A bucket without `before` takes everything later.
 * Buckets are tried in the order given. Rows without a usable date go in a
 * final `none` section, when there are any.
 *
 * @module utils/dateBuckets
 * @spec openspec/changes/computed-fields-and-buckets/specs/computed-fields/spec.md#requirement-an-index-can-group-rows-into-buckets
 */

/** Key of the section that holds rows without a usable date. */
export const NO_DATE_KEY = 'none'

/**
 * The start of the local day of `date`.
 *
 * @param {Date} date The moment.
 * @return {Date} Midnight of that day.
 */
function startOfDay(date) {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

/**
 * A value as a Date, or null when it is empty or not a date. A plain
 * `YYYY-MM-DD` date is local midnight, like the bucket limits, not UTC.
 *
 * @param {Date|string|number|null|undefined} value A Date, an ISO string or a timestamp in ms.
 * @return {Date|null} The date.
 */
function toDate(value) {
	if (value === null || value === undefined || value === '') {
		return null
	}
	const plain = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null
	if (plain) {
		return new Date(Number(plain[1]), Number(plain[2]) - 1, Number(plain[3]))
	}
	const date = value instanceof Date ? value : new Date(value)
	return Number.isNaN(date.getTime()) ? null : date
}

/**
 * The key of the bucket a date value falls in.
 *
 * @param {Date|string|number|null|undefined} value The date value of a row.
 * @param {Array<{key: string, before?: number}>} buckets The buckets, in order.
 * @param {Date} [now] The moment "today" is taken from.
 * @return {string} The bucket key, `none` for an empty or invalid date, or '' when no bucket takes it.
 */
export function bucketKeyOf(value, buckets, now = new Date()) {
	const date = toDate(value)
	if (!date) {
		return NO_DATE_KEY
	}
	const today = startOfDay(now).getTime()
	for (const bucket of Array.isArray(buckets) ? buckets : []) {
		if (typeof bucket.before !== 'number') {
			return bucket.key
		}
		const limit = new Date(today).setDate(new Date(today).getDate() + bucket.before)
		if (date.getTime() < limit) {
			return bucket.key
		}
	}
	return ''
}

/**
 * Rows as sections, one per bucket in the order given.
 *
 * Empty buckets are left out. Within a section the rows keep their order.
 *
 * @param {Array<object>} rows The rows.
 * @param {string} field The date field of a row.
 * @param {Array<{key: string, label: string, before?: number}>} buckets The buckets, in order.
 * @param {Date} [now] The moment "today" is taken from.
 * @param {string} [noDateLabel] The heading of the section without a date.
 * @return {Array<{key: string, label: string, rows: Array<object>}>} The sections.
 */
export function groupByDateBuckets(rows, field, buckets, now = new Date(), noDateLabel = '') {
	const list = Array.isArray(buckets) ? buckets : []
	const byKey = new Map(list.map((bucket) => [bucket.key, { key: bucket.key, label: bucket.label ?? bucket.key, rows: [] }]))
	const none = { key: NO_DATE_KEY, label: noDateLabel || NO_DATE_KEY, rows: [] }

	for (const row of Array.isArray(rows) ? rows : []) {
		const key = bucketKeyOf(row ? row[field] : undefined, list, now)
		if (key === NO_DATE_KEY || !byKey.has(key)) {
			none.rows.push(row)
		} else {
			byKey.get(key).rows.push(row)
		}
	}

	return [...byKey.values(), none].filter((section) => section.rows.length > 0)
}

/**
 * Bucket sections as the `{ rows, heads }` a table renders: the rows in
 * section order and, by the key of each section's first row, its head.
 *
 * @param {Array<{key: string, label: string, rows: Array<object>}>} sections The sections from `groupByDateBuckets`.
 * @param {string} rowKey The field that identifies a row.
 * @return {{rows: Array<object>, heads: Object<string, {key: string, id: string, title: string, description: string, meta: string, count: number}>}} The rows and heads.
 */
export function bucketSectionsToTable(sections, rowKey) {
	const rows = []
	const heads = {}
	for (const section of sections) {
		heads[String(section.rows[0][rowKey])] = {
			key: section.key,
			id: `cn-table-group-${String(section.key).replace(/[^A-Za-z0-9_-]/g, '-')}`,
			title: section.label,
			description: '',
			meta: String(section.rows.length),
			count: section.rows.length,
		}
		rows.push(...section.rows)
	}
	return { rows, heads }
}
