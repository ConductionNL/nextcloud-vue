// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/** Field types a manifest `form.fields` entry may name, as JSON Schema types. */
const FIELD_TYPES = ['string', 'number', 'integer', 'boolean', 'array', 'object']

/**
 * A JSON Schema built from a manifest `form.fields` list, for a form over an
 * app's own endpoint that has no OpenRegister schema (CnIndexPage `form`).
 *
 * Each entry is `{key, label?, type?, required?, description?, enum?,
 * format?, widget?, default?}`. `type` defaults to `string`; an unknown type
 * is read as `string`. Entries without a string `key` are skipped. The order
 * of the list is the order of the form, carried as `order` on each property.
 *
 * @param {Array<object>|null|undefined} fields The manifest fields.
 * @return {object|null} The schema, or null when there is no usable field.
 */
export function schemaFromFormFields(fields) {
	if (!Array.isArray(fields)) {
		return null
	}
	const properties = {}
	const required = []
	fields.forEach((field) => {
		if (!field || typeof field !== 'object' || typeof field.key !== 'string' || field.key === '') {
			return
		}
		const property = {
			type: FIELD_TYPES.includes(field.type) ? field.type : 'string',
			title: typeof field.label === 'string' && field.label !== '' ? field.label : field.key,
			order: Object.keys(properties).length,
		}
		for (const key of ['description', 'format', 'widget', 'default']) {
			if (field[key] !== undefined) {
				property[key] = field[key]
			}
		}
		if (Array.isArray(field.enum)) {
			property.enum = [...field.enum]
		}
		properties[field.key] = property
		if (field.required === true) {
			required.push(field.key)
		}
	})
	if (Object.keys(properties).length === 0) {
		return null
	}
	return { type: 'object', properties, required }
}
