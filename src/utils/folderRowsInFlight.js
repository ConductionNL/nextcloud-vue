/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * folderRowsInFlight: a register's rows already on their way are not read again.
 *
 * A `folderSidebar.source: 'register'` pane lists the objects of one
 * register/schema. An app that reads the same list for its own use (the
 * labels of a column) on the same page can hand its read here while it runs,
 * and the pane takes those rows instead of sending a request of its own; the
 * pane records its own read here the same way, for the app to take. Nothing
 * is kept once the read settles, so rows are never reused after they arrived
 * (a settled answer may predate a write).
 *
 * @module utils/folderRowsInFlight
 * @spec openspec/specs/index-page/spec.md
 */

const inFlight = new Map()

/**
 * The key of one list: its register and schema, as strings.
 *
 * @param {string|number} register The register (slug or id).
 * @param {string|number} schema The schema (slug or id).
 * @return {string} The key.
 */
function rowsKey(register, schema) {
	return JSON.stringify([String(register), String(schema)])
}

/**
 * Record a read of a register's rows until it settles. A read already
 * recorded for the same list stays; the first one is the one shared.
 *
 * @param {string|number} register The register (slug or id).
 * @param {string|number} schema The schema (slug or id).
 * @param {Promise<Array<object>>} read The read, resolving to the rows.
 * @return {void}
 */
export function shareFolderRows(register, schema, read) {
	const key = rowsKey(register, schema)
	if (!read || typeof read.then !== 'function' || inFlight.has(key)) {
		return
	}
	// A failed read gives waiting callers no rows; they read their own way.
	const rows = Promise.resolve(read).then((list) => (Array.isArray(list) ? list : null), () => null)
	inFlight.set(key, rows)
	const clear = () => {
		if (inFlight.get(key) === rows) {
			inFlight.delete(key)
		}
	}
	rows.then(clear, clear)
}

/**
 * The rows of a read that is on its way: a promise of a copy of the rows, or
 * of null when that read failed or gave no list. Undefined when no read of
 * this list is out.
 *
 * @param {string|number} register The register (slug or id).
 * @param {string|number} schema The schema (slug or id).
 * @return {Promise<Array<object>|null>|undefined} The rows on their way, if any.
 */
export function folderRowsInFlight(register, schema) {
	const rows = inFlight.get(rowsKey(register, schema))
	return rows ? rows.then((list) => (list ? [...list] : null)) : undefined
}
