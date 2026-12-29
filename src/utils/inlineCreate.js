/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * The record a related-records widget creates from its inline row
 * (`inlineCreate`): the typed values plus the link back to the page record.
 * Sending the request and showing the new row stay with the widget.
 */

/**
 * The collection URL a new related record is posted to.
 *
 * @param {string} register Register slug.
 * @param {string} schema Schema slug.
 * @return {string} The path before `generateUrl()`.
 */
export function inlineCreateUrl(register, schema) {
	return `/apps/openregister/api/objects/${encodeURIComponent(register)}/${encodeURIComponent(schema)}`
}

/**
 * Build the body of an inline create, or say what is missing.
 *
 * The link field is written last, so a typed value can never point the new
 * record at another page record. Blank strings count as not typed.
 *
 * @param {object} options The call.
 * @param {object} options.values What the user typed, by field.
 * @param {string[]} options.fields The fields the inline row offers.
 * @param {string[]} [options.required] Fields that must have a value.
 * @param {string} options.linkField The field of the new record that names the page record.
 * @param {string} options.pageObjectId Id of the page record.
 * @return {{ payload: (object|null), missing: string[] }} The body, or the required fields still empty.
 */
export function buildInlineCreatePayload({ values, fields, required = [], linkField, pageObjectId }) {
	const typed = {}
	for (const field of fields) {
		const value = values ? values[field] : undefined
		const blank = value === undefined || value === null || (typeof value === 'string' && value.trim() === '')
		if (!blank) {
			typed[field] = typeof value === 'string' ? value.trim() : value
		}
	}

	const missing = required.filter((field) => typed[field] === undefined)
	if (missing.length > 0 || !linkField || !pageObjectId) {
		return { payload: null, missing }
	}

	return { payload: { ...typed, [linkField]: pageObjectId }, missing: [] }
}
