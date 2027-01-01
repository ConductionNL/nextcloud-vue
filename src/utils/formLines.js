/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * formLines — the value rules of a form page `lines` field: a field whose
 * value is an array of objects, one per row, each row holding the field's
 * own sub-fields (`field.fields`).
 *
 * Pure and side-effect free, so CnFormPage and the tests share one rule.
 *
 * @spec openspec/changes/form-page-lines-field/specs/manifest-form-logic/spec.md
 * @module utils/formLines
 */
import { translate as ncTranslate } from '@nextcloud/l10n'
import { validateFieldValue } from './formValidation.js'

/**
 * Whether `field` is a `lines` field.
 *
 * @param {object} field The formField shape.
 * @return {boolean} True for `type: "lines"`.
 */
export function isLinesField(field) {
	return !!(field && typeof field === 'object' && field.type === 'lines')
}

/**
 * The fewest rows a `lines` field keeps: `minItems`, at least 1.
 *
 * @param {object} field The formField shape.
 * @return {number} The minimum row count.
 */
export function minRowsOf(field) {
	const min = Number(field && field.minItems)
	return Number.isFinite(min) && min >= 1 ? Math.floor(min) : 1
}

/**
 * `count` empty rows.
 *
 * @param {number} count How many rows.
 * @return {Array<object>} The empty rows.
 */
export function emptyRows(count) {
	return Array.from({ length: Math.max(1, count) }, () => ({}))
}

/**
 * The values a form opens with, with every `lines` field that has no array
 * yet given its minimum number of empty rows. An array already in `values`
 * (an initial value, a default or a loaded record) is kept as it is.
 *
 * @param {Array<object>} fields The form's fields.
 * @param {object} values The values so far.
 * @return {object} The values with the rows filled in.
 */
export function withLinesRows(fields, values) {
	const out = { ...(values || {}) }
	;(Array.isArray(fields) ? fields : []).forEach((field) => {
		if (isLinesField(field) && typeof field.key === 'string' && !Array.isArray(out[field.key])) {
			out[field.key] = emptyRows(minRowsOf(field))
		}
	})
	return out
}

/**
 * A sub-field with `required: true` checked as `validation.required`, so the
 * two spellings CnFormPage accepts on a top-level field mean the same in a row.
 *
 * @param {object} sub The sub-field.
 * @return {object} The sub-field to validate.
 */
function withRequired(sub) {
	if (sub.required === true && !(sub.validation && sub.validation.required)) {
		return { ...sub, validation: { ...(sub.validation || {}), required: true } }
	}
	return sub
}

/**
 * Validate every row of a `lines` field against its sub-fields'
 * `validation`, the same way a top-level field is validated.
 *
 * `message` is what the field as a whole shows (the first failing cell,
 * named by row number and sub-field label), or null when every row passes.
 * `rows[index][subKey]` is the message for one cell.
 *
 * @param {object} field The `lines` field.
 * @param {unknown} value The field's value, an array of row objects.
 * @param {(key: string) => string} [translate] Translator for labels and custom messages.
 * @return {{message: string|null, rows: Array<object>}} The result.
 */
export function validateLineRows(field, value, translate) {
	const tr = typeof translate === 'function' ? translate : (key) => key
	const rows = Array.isArray(value) ? value : []
	const subs = (Array.isArray(field && field.fields) ? field.fields : [])
		.filter((sub) => sub && typeof sub.key === 'string' && sub.key !== '')
		.map(withRequired)
	let message = null
	const rowErrors = rows.map((row, index) => {
		const errors = {}
		subs.forEach((sub) => {
			const cell = row && typeof row === 'object' ? row[sub.key] : undefined
			const cellMessage = validateFieldValue(sub, cell, tr)
			if (!cellMessage) {
				return
			}
			errors[sub.key] = cellMessage
			if (message === null) {
				const empty = validateFieldValue({ type: sub.type, validation: { required: true } }, cell) !== null
				message = sub.validation.required && empty
					? ncTranslate('nextcloud-vue', 'Row {n}: {field} is required.', { n: index + 1, field: tr(sub.label || sub.key) })
					: cellMessage
			}
		})
		return errors
	})
	if (message === null && field && field.validation && field.validation.required && rows.length === 0) {
		message = ncTranslate('nextcloud-vue', 'This field is required')
	}
	return { message, rows: rowErrors }
}
