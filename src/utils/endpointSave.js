// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

import { savedObjectId } from './actionsDispatcher.js'

/**
 * The request a form save makes to an app's own endpoint instead of the
 * object store (CnIndexPage `saveEndpoint`).
 *
 * `config.create` is the create url (POST); `config.update` the update url,
 * where `{id}` (or `:id`) is the edited object's id, sent with
 * `config.updateMethod` (default PATCH). `config.fields` limits the body to
 * those keys; without it the whole form is sent.
 *
 * @param {{create?: string, update?: string, updateMethod?: string, fields?: Array<string>}} config The endpoint config.
 * @param {object} formData The form's values.
 * @param {object|null} item The edited object, or null on create.
 * @return {{url: string, method: string, body: object}|null} The request, or null when the config has no url for it.
 */
export function endpointSaveRequest(config, formData, item) {
	if (!config || typeof config !== 'object') {
		return null
	}
	const body = Array.isArray(config.fields)
		? Object.fromEntries(config.fields.filter((key) => formData[key] !== undefined).map((key) => [key, formData[key]]))
		: { ...formData }
	if (!item) {
		return typeof config.create === 'string' && config.create !== ''
			? { url: config.create, method: 'POST', body }
			: null
	}
	const id = savedObjectId(item)
	if (typeof config.update !== 'string' || config.update === '' || id === null || id === undefined || id === '') {
		return null
	}
	const url = config.update.replace(/\{id\}|:id\b/g, encodeURIComponent(String(id)))
	const method = ['PUT', 'PATCH', 'POST'].includes(String(config.updateMethod || '').toUpperCase())
		? String(config.updateMethod).toUpperCase()
		: 'PATCH'
	return { url, method, body }
}

/**
 * What a refused save tells the form: per-field messages from an
 * `{errors: {field: message}}` body, or the body's `error` (or `message`) on
 * `config.errorField` when set, else as a form-level message.
 *
 * @param {{status?: number, body?: object, message?: string}} err The error a save threw.
 * @param {{errorField?: string}} config The endpoint config.
 * @return {{fields: object, message: string}} Field messages and a form-level message.
 */
export function endpointSaveErrors(err, config = {}) {
	const body = err && err.body && typeof err.body === 'object' ? err.body : {}
	const text = typeof body.error === 'string' && body.error !== ''
		? body.error
		: (typeof body.message === 'string' && body.message !== '' ? body.message : '')
	if (body.errors && typeof body.errors === 'object' && !Array.isArray(body.errors)) {
		const fields = Object.fromEntries(Object.entries(body.errors).filter(([, msg]) => typeof msg === 'string'))
		if (Object.keys(fields).length > 0) {
			return { fields, message: text }
		}
	}
	if (text !== '' && config && typeof config.errorField === 'string' && config.errorField !== '') {
		return { fields: { [config.errorField]: text }, message: '' }
	}
	return { fields: {}, message: text || (err && err.message) || 'Save failed' }
}
