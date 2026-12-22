// SPDX-License-Identifier: EUPL-1.2
// Copyright (C) 2026 Conduction B.V.

/**
 * Turn a server's per-field validation errors into a map keyed by form field.
 *
 * OpenRegister answers a refused save with `errors: [{ property, keyword,
 * message }]`, where `property` is a dot path (`address.postcode`). A form
 * field is a top-level property, so the entry lands under the path's first
 * segment. A map of `field → message` (or `field → [messages]`) passes through.
 * An entry without a property has no field to sit under and is left out; its
 * message still reaches the form-level note.
 *
 * @param {Array|object|null|undefined} fields The `fields` of a parsed ApiError.
 * @return {{[key: string]: string}} One message per field key; the first entry wins.
 * @spec openspec/changes/modelling-validation-messages/specs/schema-validation-messages/spec.md
 */
export function fieldErrorsFrom(fields) {
	const result = {}
	if (!fields || typeof fields !== 'object') {
		return result
	}

	const put = (key, message) => {
		if (typeof key !== 'string' || key === '' || result[key] !== undefined) {
			return
		}
		let text = Array.isArray(message) ? message.find((m) => typeof m === 'string' && m !== '') : message
		if (text && typeof text === 'object') {
			text = text.message
		}
		if (typeof text === 'string' && text !== '') {
			result[key] = text
		}
	}

	if (Array.isArray(fields)) {
		for (const entry of fields) {
			if (!entry || typeof entry !== 'object' || typeof entry.property !== 'string') {
				continue
			}
			const key = entry.property.replace(/^\//, '').split(/[./]/)[0]
			put(key, entry.message)
		}
		return result
	}

	for (const [key, message] of Object.entries(fields)) {
		put(key, message)
	}
	return result
}

/**
 * The per-field errors of a refused write's response body, keyed by form field.
 *
 * Reads the shapes a refusal arrives in: OpenRegister's validation list
 * (`errors: [{ property, message }]`), a hook's refusal that names its field
 * (`errors: { message, property }`, or `errors: { fields: { name: message } }`).
 * A refusal that names no field answers an empty map, so the caller keeps
 * showing it as the form's own message.
 *
 * @param {object|null|undefined} data The response body.
 * @return {{[key: string]: string}} One message per field key.
 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-refused-save-names-its-field
 */
export function refusalFieldErrors(data) {
	const errors = data && typeof data === 'object' ? data.errors : null
	if (!errors || typeof errors !== 'object') {
		return {}
	}
	if (Array.isArray(errors)) {
		return fieldErrorsFrom(errors)
	}
	if (errors.fields && typeof errors.fields === 'object') {
		return fieldErrorsFrom(errors.fields)
	}
	if (typeof errors.property === 'string' && errors.property !== '') {
		const message = [errors.message, data.message, data.error].find((text) => typeof text === 'string' && text !== '')
		return message ? fieldErrorsFrom([{ property: errors.property, message }]) : {}
	}
	return {}
}

export default fieldErrorsFrom
