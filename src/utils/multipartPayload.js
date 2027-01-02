// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/**
 * Build a multipart body for an action form that has a file field.
 *
 * A file field holds the picked file as a `data:` URL. This turns each one
 * into a real file part and sends the other values as text parts, so the
 * endpoint receives a normal upload.
 *
 * @spec openspec/changes/form-page-action-mode/specs/manifest-form-page-type/spec.md
 */

const DATA_URL = /^data:([^;,]*)(;base64)?,(.*)$/s

/**
 * Decode a `data:` URL into a Blob.
 *
 * @param {string} dataUrl The `data:` URL.
 * @return {Blob|null} The file contents, or null when it is not a data URL.
 */
function blobFromDataUrl(dataUrl) {
	const match = DATA_URL.exec(dataUrl)
	if (!match) {
		return null
	}
	const mime = match[1] || 'application/octet-stream'
	if (!match[2]) {
		return new Blob([decodeURIComponent(match[3])], { type: mime })
	}
	const binary = atob(match[3])
	const bytes = new Uint8Array(binary.length)
	for (let index = 0; index < binary.length; index++) {
		bytes[index] = binary.charCodeAt(index)
	}
	return new Blob([bytes], { type: mime })
}

/**
 * Build the multipart body for a payload, or null when no file field holds a
 * file to upload (the payload is then sent as JSON, as before).
 *
 * @param {object} payload The form values by field key.
 * @param {Array<{key: string, type?: string}>} fields The form's fields.
 * @return {FormData|null} The body, or null when there is nothing to upload.
 * @spec openspec/changes/form-page-action-mode/specs/manifest-form-page-type/spec.md#requirement-an-action-form-shows-the-endpoints-answer
 */
export function buildMultipartPayload(payload, fields) {
	const fileKeys = (fields || []).filter((field) => field && field.type === 'file').map((field) => field.key)
	const uploads = fileKeys.filter((key) => typeof payload?.[key] === 'string' && payload[key].startsWith('data:'))
	if (uploads.length === 0) {
		return null
	}
	const body = new FormData()
	for (const [key, value] of Object.entries(payload)) {
		const blob = uploads.includes(key) ? blobFromDataUrl(value) : null
		if (blob !== null) {
			body.append(key, blob, key)
		} else if (value !== undefined && value !== null) {
			body.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value))
		}
	}
	return body
}
