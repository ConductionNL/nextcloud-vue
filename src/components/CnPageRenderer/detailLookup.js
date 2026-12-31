/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Find the record a detail page's address names when the page declares
 * `config.lookupField` (detail-lookup-field, nextcloud-vue#3788).
 *
 * The native read runs first: OpenRegister resolves an id, a uuid,
 * `@self.slug` or `@self.uri`. Only when it finds nothing is the collection
 * asked for the one record whose `lookupField` property equals the value,
 * so `/compliance/regulations/AVG` opens the Regulation whose own `slug` is
 * `AVG`.
 */

/**
 * The id a record is read by: its `id`, else its `@self.id`, else its uuid.
 *
 * @param {object} record The record.
 * @return {string} The id, or '' when it has none.
 */
export function recordIdOf(record) {
	if (!record || typeof record !== 'object') {
		return ''
	}
	const self = record['@self'] && typeof record['@self'] === 'object' ? record['@self'] : {}
	const id = record.id ?? self.id ?? record.uuid ?? self.uuid ?? ''
	return id === null ? '' : String(id)
}

/**
 * Resolve the record an address value names.
 *
 * @param {object} options The lookup.
 * @param {object} options.store The object store (`fetchObject`, `fetchCollectionForOptions`).
 * @param {string} options.slug The registered type slug.
 * @param {string} options.value The value from the address.
 * @param {string} [options.lookupField] The record property that may hold the value.
 * @return {Promise<{id: string, record: object}|null>} The record and the id it is read by, or null when nothing matches.
 */
export async function resolveDetailRecord({ store, slug, value, lookupField = '' }) {
	if (!store || typeof value !== 'string' || value === '') {
		return null
	}
	const native = await store.fetchObject(slug, value).catch(() => null)
	if (native && typeof native === 'object' && recordIdOf(native) !== '') {
		return { id: recordIdOf(native), record: native }
	}
	if (typeof lookupField !== 'string' || lookupField === '' || typeof store.fetchCollectionForOptions !== 'function') {
		return null
	}
	const rows = await store.fetchCollectionForOptions(slug, { [lookupField]: value, _limit: 2 }).catch(() => null)
	const matches = (Array.isArray(rows) ? rows : []).filter((row) => row && String(row[lookupField]) === value)
	// Two records with the same key is not one record: show none rather than guess.
	if (matches.length !== 1 || recordIdOf(matches[0]) === '') {
		return null
	}
	return { id: recordIdOf(matches[0]), record: matches[0] }
}
