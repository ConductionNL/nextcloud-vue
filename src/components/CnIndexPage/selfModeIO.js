import { discardResponseBody } from '../../utils/discardResponseBody.js'
import { buildHeaders, buildQueryString, prefixUrl } from '../../utils/headers.js'

/**
 * The field values a page's `copy.overrides` gives every copy, as a plain
 * object; `{}` for anything else.
 *
 * @param {unknown} overrides The page's `copy.overrides`.
 * @return {object} The values.
 * @spec openspec/specs/index-copy-overrides/spec.md#requirement-a-copy-can-start-with-field-values-of-its-own
 */
export function copyOverrideValues(overrides) {
	return overrides && typeof overrides === 'object' && !Array.isArray(overrides) ? { ...overrides } : {}
}

/**
 * Build a copy-ready payload from a source object — strips identity so the
 * store treats the save as a create, applies the page's copy `overrides`,
 * then writes `newName` into `nameField`.
 *
 * @param {object} source Row to copy from.
 * @param {string} newName Name to set on the copy.
 * @param {string} nameField Property on the object holding its name.
 * @param {object} [overrides] Field values the copy starts with (`copy.overrides`).
 * @return {object}
 */
export function cloneObjectForCopy(source, newName, nameField, overrides = {}) {
	const { id, uuid, '@self': _self, ...rest } = source
	const clone = { ...JSON.parse(JSON.stringify(rest)), ...copyOverrideValues(overrides) }
	if (nameField) {
		clone[nameField] = newName
	}
	return clone
}

/**
 * Save a Blob to disk via a temporary object-URL anchor.
 *
 * @param {Blob} blob File contents.
 * @param {string} filename Suggested filename.
 */
export function triggerBlobDownload(blob, filename) {
	const blobUrl = window.URL.createObjectURL(blob)
	const a = document.createElement('a')
	a.href = blobUrl
	a.download = filename
	document.body.appendChild(a)
	a.click()
	document.body.removeChild(a)
	window.URL.revokeObjectURL(blobUrl)
}

/**
 * Parse `filename` out of a Content-Disposition header value.
 *
 * @param {string} disposition Raw header value.
 * @param {string} fallback Filename to return when no match.
 * @return {string}
 */
export function parseDispositionFilename(disposition, fallback) {
	const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition || '')
	return match ? decodeURIComponent(match[1]) : fallback
}

/**
 * @param {{ register: string, schema: string, format: string, ids?: Array<string|number>, query?: object, excludePersonal?: boolean }} params The export
 *   target: the OpenRegister `register` and `schema` slugs, plus the export
 *   `format` (`'csv'`, `'excel'`, …) sent as the `type` query parameter. `'excel'`
 *   is the only format whose downloaded extension differs (`xlsx`). With `ids`
 *   only those rows are exported; otherwise `query` (the list's own query,
 *   paging dropped) narrows the export to the rows the list matches. With
 *   `excludePersonal` the fields the schema declares personal data are left out.
 * @return {Promise<void>} Resolves once the browser download has been triggered;
 *   rejects when the server responds non-2xx.
 */
export async function runSelfExportRequest({ register, schema, format, ids, query, excludePersonal = false }) {
	const base = `/apps/openregister/api/objects/${register}/${schema}/export`
	const { _limit, _page, ...rest } = query || {}
	const params = Array.isArray(ids) && ids.length > 0 ? { type: format, ids } : { ...rest, type: format }
	if (excludePersonal === true) {
		params._excludePersonal = 'true'
	}
	const url = prefixUrl(base) + buildQueryString(params)
	const response = await fetch(url, { method: 'GET', headers: buildHeaders() })
	if (!response.ok) {
		discardResponseBody(response)
		throw new Error(`Export failed (${response.status})`)
	}
	const blob = await response.blob()
	const ext = format === 'excel' ? 'xlsx' : (format || 'csv')
	const filename = parseDispositionFilename(
		response.headers.get('content-disposition'),
		`${register}_${schema}.${ext}`,
	)
	triggerBlobDownload(blob, filename)
}

/**
 * @param {{ register: string, schema: string|null, file: File, dryRun?: boolean }} params The import
 *   target: the OpenRegister `register` slug, the `schema` slug (required for a
 *   CSV upload, which cannot carry its own schema; `null` otherwise), the
 *   user-picked `file` posted as multipart form data, and `dryRun` to check the
 *   rows without saving any.
 * @return {Promise<object|null>} The server's import report (`summary` per sheet),
 *   or null when the response has no JSON body; rejects when no file was
 *   selected or the server responds non-2xx.
 */
export async function runSelfImportRequest({ register, schema, file, dryRun = false }) {
	if (!file) {
		throw new Error('No file selected')
	}
	const ext = (file.name.split('.').pop() || '').toLowerCase()
	const isCsv = ext === 'csv' && !!schema
	let path = `/apps/openregister/api/registers/${register}/import`
	const query = {}
	if (isCsv) {
		query.schema = schema
	}
	if (dryRun) {
		query.dryRun = 'true'
	}
	path += buildQueryString(query)
	const formData = new FormData()
	formData.append('file', file)
	if (isCsv) {
		formData.append('schema', schema)
	}
	// buildHeaders(null) — CSRF + OCS but no Content-Type, so the browser
	// sets the multipart boundary itself.
	const response = await fetch(prefixUrl(path), {
		method: 'POST',
		headers: buildHeaders(null),
		body: formData,
	})
	if (!response.ok) {
		discardResponseBody(response)
		throw new Error(`Import failed (${response.status})`)
	}
	try {
		return await response.json()
	} catch {
		return null
	}
}
