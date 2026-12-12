import { translateValidationMessage } from './validationMessages.js'

/**
 * Unified error shape returned by all store actions.
 *
 * @typedef {object} ApiError
 * @property {number} status HTTP status code (0 for network errors)
 * @property {string} message Human-readable error message
 * @property {object|null} details Validation errors or additional details
 * @property {boolean} isValidation Whether this is a validation error (400/422)
 * @property {object|null} fields Per-field validation errors
 * @property {number|null} [position] The 1-based character a refused search term stopped at (400 only)
 */

/**
 * Extract a human-readable message from a validation-error payload.
 *
 * The backend may express validation errors as a plain string, an array of
 * strings, an array of `{ property, message }` objects (OpenRegister), or an
 * object map of `field → message`. Pull every available message out so the
 * actual problem is shown instead of a generic fallback.
 *
 * @param {string|Array|object|null} errors The raw error payload
 * @return {string|null} Joined message string, or null when nothing usable
 */
function extractValidationMessage(errors) {
	if (typeof errors === 'string') {
		return translateValidationMessage(errors)
	}

	const pick = (entry) => {
		if (typeof entry === 'string') {
			return entry
		}
		if (entry && typeof entry === 'object') {
			return entry.message || entry.error || null
		}
		return null
	}

	let messages = []
	if (Array.isArray(errors)) {
		messages = errors.map(pick)
	} else if (errors && typeof errors === 'object') {
		messages = Object.values(errors).map(pick)
	}

	messages = messages.filter(Boolean).map(translateValidationMessage)
	return messages.length ? messages.join('\n') : null
}

/**
 * The human sentence an error body carries, if any: RFC 7807 `detail`, then
 * `message`, then `error` (a bare string body counts too). A machine slug such
 * as `precondition-unmet` (no space) is not a sentence and is skipped.
 *
 * @param {object|string|null} body The parsed response body
 * @return {string|null} The sentence, or null
 * @spec openspec/specs/api-errors/spec.md
 */
function serverReason(body) {
	const candidates = typeof body === 'string'
		? [body]
		: (body && typeof body === 'object' ? [body.detail, body.message, body.error] : [])
	const sentence = candidates.find((value) => typeof value === 'string' && value.trim().includes(' '))
	return sentence ? sentence.trim() : null
}

/**
 * Split OpenRegister's rule refusals (`x-openregister-validations`: entries
 * carrying `properties` and a `message`) into a message per named property and
 * the messages that name none.
 *
 * @param {unknown} entries The body's `validationErrors` / `errors` value.
 * @return {{fields: object, formMessage: string|null}|null} Null when the value is no list of refusals.
 * @spec openspec/specs/dialog-system/spec.md#requirement-a-rule-refusal-lands-under-the-fields-it-names
 */
export function ruleRefusals(entries) {
	if (!Array.isArray(entries)) {
		return null
	}
	const refusals = entries.filter((entry) => entry && typeof entry === 'object' && typeof entry.message === 'string' && entry.message !== '')
	if (refusals.length === 0) {
		return null
	}
	const fields = {}
	const formLevel = []
	for (const entry of refusals) {
		const properties = Array.isArray(entry.properties) ? entry.properties.filter((p) => typeof p === 'string' && p !== '') : []
		if (properties.length === 0) {
			formLevel.push(entry.message)
			continue
		}
		for (const property of properties) {
			fields[property] = fields[property] ? `${fields[property]} ${entry.message}` : entry.message
		}
	}
	return { fields, formMessage: formLevel.length > 0 ? formLevel.join(' ') : null }
}

/**
 * Parse an HTTP error response into a unified ApiError shape.
 *
 * Merges the best of Pipelinq's _parseResponseError (field extraction)
 * and Dossiq's _parseError (status-specific messages, isValidation flag).
 *
 * @param {Response} response The fetch Response object
 * @param {string} type The object type slug (used in error messages)
 * @return {Promise<ApiError>} Parsed error object
 */
export async function parseResponseError(response, type) {
	const status = response.status
	let details = null
	let fields = null
	let position = null
	let reason = null
	let message

	try {
		const body = await response.json()
		reason = serverReason(body)
		if (typeof body === 'string') {
			// Some endpoints return the error as a bare JSON string rather than
			// an object (e.g. OpenRegister object-save returns the validation
			// message directly: `new JSONResponse(data: $e->getMessage())`).
			details = body
		} else if (body && typeof body === 'object') {
			details = body.errors || body.error || body.message || null
			fields = body.validationErrors || body.errors || null
			position = Number.isInteger(body.position) && body.position > 0 ? body.position : null
		}
	} catch {
		// Response body is not JSON
	}

	const refusals = ruleRefusals(fields)

	switch (true) {
		case status === 400 || status === 422:
			if (refusals) {
				fields = refusals.fields
			}
			// A bare machine slug (`malware-found`) is no message: the server's own sentence explains it better.
			message = (refusals && refusals.formMessage)
				|| (typeof details === 'string' && !/\s/.test(details.trim()) && reason)
				|| extractValidationMessage(details)
				|| `Validation failed for ${type}`
			return {
				status,
				message,
				details,
				isValidation: true,
				fields,
				position,
				toString() {
					return this.message
				},
			}
		case status === 401:
			message = 'Session expired, please log in again'
			break
		case status === 403:
			// OpenRegister explains some refusals ("... cannot be deleted through the object API ... Merge it instead.").
			message = reason || 'You do not have permission to perform this action'
			break
		case status === 404:
			message = `The requested ${type} could not be found`
			break
		case status === 409:
			// A 409 is not always an edit race: OpenRegister also answers 409
			// for a frozen object ("it was frozen by admin on ..."), a link that
			// already exists or an unmet action precondition. Its own sentence
			// tells the user why; the race text is the fallback.
			message = reason || `This ${type} was modified by another user. Please reload.`
			break
		case status >= 500:
			message = 'An unexpected server error occurred. Please try again.'
			break
		default:
			message = response.statusText || 'An unexpected error occurred'
	}

	return {
		status,
		message,
		details,
		isValidation: false,
		fields,
		toString() {
			return this.message
		},
	}
}

/**
 * Unpack an AXIOS error into the parts a caller needs to explain itself.
 *
 * `parseResponseError` above takes a fetch `Response` (and awaits `.json()`).
 * Axios has already parsed the body onto `error.response.data`, and its
 * `error.message` is only ever the useless generic "Request failed with status
 * code 409" — so a `catch (e) { this.error = e.message }` throws away whatever
 * the server actually said. This pulls that back out.
 *
 * OpenRegister returns machine-readable refusals such as
 * `{ error: 'schema-has-objects', objectCount: 3 }`; `code` carries that slug so
 * a caller can render a specific, actionable message (and offer a way forward)
 * instead of echoing an HTTP status at the user.
 *
 * @param {object} error The caught axios error.
 * @return {{status: number, code: string|null, message: string|null, data: object|null}}
 *   `code` is the server's error slug when it sent one; `message` is the best
 *   human-readable string available from the body, or null when it sent none.
 */
export function parseAxiosError(error) {
	const response = (error && error.response) || null
	const status = (response && response.status) || 0
	const data = (response && response.data) || null

	// The body may be a bare string, or an object carrying `error` / `message`.
	let code = null
	let message = null
	if (typeof data === 'string' && data !== '') {
		message = data
	} else if (data && typeof data === 'object') {
		if (typeof data.error === 'string') {
			code = data.error
		}
		message = (typeof data.message === 'string' && data.message)
			|| (typeof data.error === 'string' && data.error)
			|| null
	}

	return { status, code, message, data }
}

/**
 * Create a network error object for fetch failures (no response).
 *
 * @param {Error} error The caught error
 * @return {ApiError} Network error object
 */
export function networkError(error) {
	return {
		status: 0,
		message: error.message || 'A network error occurred. Check your connection and try again.',
		details: null,
		isValidation: false,
		fields: null,
		toString() {
			return this.message
		},
	}
}

/**
 * Create a generic error object from a caught exception.
 *
 * @param {Error} error The caught error
 * @return {ApiError} Generic error object
 */
export function genericError(error) {
	return {
		status: null,
		message: error.message,
		details: null,
		isValidation: false,
		fields: null,
		toString() {
			return this.message
		},
	}
}
