/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The pure half of CnBulkEditDialog: which fields are offered, what one value
 * becomes as job parameters, and which lifecycle steps a selection allows.
 *
 * @module components/CnBulkEditDialog/bulkEdit
 */

import { fieldsFromSchema } from '../../utils/schema.js'

/**
 * The fields a page lets the user change in bulk, as `cnRenderFormField`
 * shapes, in the order the page declared them. A declared key the schema does
 * not have, or holds read-only, is not offered.
 *
 * @param {object|null} schema The page's schema (with `properties`).
 * @param {Array<string>} declared `bulkEdit.fields`.
 * @param {Function} [translate] Translator for labels.
 * @return {Array<{key: string, label: string, type: string, enum?: Array, widget?: string}>} The fields.
 */
export function bulkFieldsOf(schema, declared, translate) {
	const keys = Array.isArray(declared) ? declared.filter((k) => typeof k === 'string' && k !== '') : []
	if (keys.length === 0 || !schema || typeof schema !== 'object' || !schema.properties) {
		return []
	}
	const fields = fieldsFromSchema(schema, { include: keys, translate })
	const byKey = new Map(fields.map((f) => [f.key, f]))
	return keys.filter((key) => byKey.has(key) && !byKey.get(key).readOnly).map((key) => formFieldOf(byKey.get(key), translate))
}

/**
 * One schema field as the shared field renderer's shape.
 *
 * @param {object} field A `fieldsFromSchema` field.
 * @param {(text: string) => string} [translate] Translator for the enum option labels (English in the schema).
 * @return {object} The `cnRenderFormField` field.
 */
export function formFieldOf(field, translate) {
	const base = { key: field.key, label: field.label || field.key }
	if (Array.isArray(field.enum) && field.enum.length > 0) {
		const labels = field.enumLabels || {}
		const tr = typeof translate === 'function' ? translate : (text) => text
		return { ...base, type: 'enum', enum: field.enum.map((value) => ({ value, label: tr(labels[value] || String(value)) })) }
	}
	if (field.type === 'boolean') {
		return { ...base, type: 'boolean' }
	}
	if (field.type === 'integer' || field.type === 'number') {
		return { ...base, type: 'number' }
	}
	if (field.widget === 'textarea') {
		return { ...base, type: 'string', widget: 'textarea' }
	}
	return { ...base, type: 'string' }
}

/**
 * The `openregister:set-properties` parameters for one value, or null when
 * there is nothing to send: an untouched empty input sends nothing, and only
 * "clear this field" sends `null`.
 *
 * @param {string} key The property.
 * @param {*} value The value the user gave.
 * @param {boolean} clear Whether the user chose to clear the field.
 * @return {{properties: object}|null} The parameters.
 */
export function setFieldParameters(key, value, clear) {
	if (!key) {
		return null
	}
	if (clear) {
		return { properties: { [key]: null } }
	}
	if (value === undefined || value === null || value === '') {
		return null
	}
	return { properties: { [key]: value } }
}

/**
 * The lifecycle actions available on at least one selected row, each with how
 * many rows allow it. A row where the action is blocked does not count.
 *
 * @param {Array<{actions: Array<object>}>} perRow `readAvailableActions` answers, one per row.
 * @param {Function} [labelFor] `(action) => label`.
 * @return {Array<{action: string, label: string, count: number}>} The union, in first-seen order.
 */
export function unionOfAvailableActions(perRow, labelFor = defaultActionLabel) {
	const union = new Map()
	for (const answer of perRow || []) {
		const seen = new Set()
		for (const entry of (answer && answer.actions) || []) {
			if (!entry || !entry.action || seen.has(entry.action)) {
				continue
			}
			seen.add(entry.action)
			const current = union.get(entry.action) || { action: entry.action, label: labelFor(entry), count: 0 }
			if (entry.blocked !== true) {
				current.count++
			}
			union.set(entry.action, current)
		}
	}
	return [...union.values()]
}

/**
 * A step's label: its own, else its key made readable.
 *
 * @param {object} entry The available action.
 * @return {string} The label.
 */
export function defaultActionLabel(entry) {
	if (entry && typeof entry.label === 'string' && entry.label.trim() !== '') {
		return entry.label
	}
	const src = String((entry && (entry.action || entry.to)) || '')
	return src.charAt(0).toUpperCase() + src.slice(1).replace(/[_-]+/g, ' ')
}

/**
 * The job's selection: the page's query when the user chose every matching
 * row, otherwise the ticked ids.
 *
 * @param {Array<string|number>} ids The ticked ids.
 * @param {object|null} query The query selection, when every matching row was chosen.
 * @return {{ids: Array<string>}|{query: object}} The selection.
 */
export function selectionFor(ids, query) {
	if (query && typeof query === 'object') {
		return { query }
	}
	return { ids: (ids || []).map(String) }
}
