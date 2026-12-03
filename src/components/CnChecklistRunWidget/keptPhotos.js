// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2

/**
 * The photos a checklist run keeps on the device while there is no
 * connection (`keepOffline`), in the browser's IndexedDB, one record per run.
 * Answers go to local storage; photos are too large for it.
 *
 * Every function degrades to doing nothing when IndexedDB is missing or
 * refuses, so a run without it still keeps its photos for as long as the
 * page stays open.
 *
 * @spec openspec/changes/checklist-run-keeps-answers-offline/specs/checklist-run-widget/spec.md
 */

const DB_NAME = 'cn-checklist-run'
const STORE = 'photos'

/**
 * Open the database, creating its one store on first use.
 *
 * @return {Promise<IDBDatabase|null>} The database, or null without IndexedDB.
 */
function openDb() {
	return new Promise((resolve) => {
		if (typeof indexedDB === 'undefined') {
			resolve(null)
			return
		}
		try {
			const request = indexedDB.open(DB_NAME, 1)
			request.onupgradeneeded = () => request.result.createObjectStore(STORE)
			request.onsuccess = () => resolve(request.result)
			request.onerror = () => resolve(null)
		} catch {
			resolve(null)
		}
	})
}

/**
 * Run one request on the store and close the database after.
 *
 * @param {'readonly'|'readwrite'} mode The transaction mode.
 * @param {(store: IDBObjectStore) => IDBRequest} make Builds the request from the store.
 * @return {Promise<unknown>} The request's result, or undefined on failure.
 */
async function withStore(mode, make) {
	const db = await openDb()
	if (db === null) {
		return undefined
	}
	return new Promise((resolve) => {
		try {
			const request = make(db.transaction(STORE, mode).objectStore(STORE))
			request.onsuccess = () => {
				db.close()
				resolve(request.result)
			}
			request.onerror = () => {
				db.close()
				resolve(undefined)
			}
		} catch {
			db.close()
			resolve(undefined)
		}
	})
}

/**
 * A file's bytes, from `arrayBuffer()` or a FileReader where that is missing.
 *
 * @param {Blob} file The file.
 * @return {Promise<ArrayBuffer>} Its bytes.
 */
function bytesOf(file) {
	if (typeof file.arrayBuffer === 'function') {
		return file.arrayBuffer()
	}
	return new Promise((resolve, reject) => {
		const reader = new FileReader()
		reader.onload = () => resolve(reader.result)
		reader.onerror = () => reject(reader.error)
		reader.readAsArrayBuffer(file)
	})
}

/**
 * Keep a run's held photos on the device, replacing what it kept before.
 *
 * @param {string} key The run's device key; '' keeps nothing.
 * @param {object} photos The held files, by question id.
 * @return {Promise<void>}
 */
export async function keepPhotos(key, photos) {
	if (!key) {
		return
	}
	const kept = {}
	for (const [id, files] of Object.entries(photos || {})) {
		if (Array.isArray(files) && files.length > 0) {
			kept[id] = await Promise.all(files.map(async (file) => ({
				name: file.name || 'photo',
				type: file.type || '',
				lastModified: file.lastModified || Date.now(),
				bytes: await bytesOf(file),
			})))
		}
	}
	if (Object.keys(kept).length === 0) {
		await forgetPhotos(key)
		return
	}
	await withStore('readwrite', (store) => store.put(kept, key))
}

/**
 * The photos a run kept on the device, as files by question id.
 *
 * @param {string} key The run's device key; '' reads nothing.
 * @return {Promise<object>} The files by question id, or an empty object.
 */
export async function readPhotos(key) {
	if (!key) {
		return {}
	}
	const kept = await withStore('readonly', (store) => store.get(key))
	if (!kept || typeof kept !== 'object') {
		return {}
	}
	const photos = {}
	for (const [id, entries] of Object.entries(kept)) {
		if (Array.isArray(entries)) {
			photos[id] = entries.map((entry) => new File([entry.bytes], entry.name, { type: entry.type, lastModified: entry.lastModified }))
		}
	}
	return photos
}

/**
 * Forget the photos a run kept on the device.
 *
 * @param {string} key The run's device key; '' forgets nothing.
 * @return {Promise<void>}
 */
export async function forgetPhotos(key) {
	if (!key) {
		return
	}
	await withStore('readwrite', (store) => store.delete(key))
}
