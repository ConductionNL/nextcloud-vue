/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Content templates offered where a note or a task is written: the option a
 * CnTemplateSelect draws, and what a picked template fills in.
 *
 * A template only fills a field that is still empty. What the user typed is
 * never written over.
 */

import { resolveFilterTokens } from './resolveFilterTokens.js'

/**
 * One row of a template list as an option: `{ id, name, body, presets }`.
 *
 * Reads `id` (or `uuid`), `name`, `body` and `presets`. A row without an id
 * is no option.
 *
 * @param {object} row One row of the template endpoint.
 * @return {object|null} The option, or null.
 */
export function contentTemplateOption(row) {
	const id = row ? (row.id ?? row.uuid) : null
	if (id === null || id === undefined || id === '') {
		return null
	}
	const presets = row.presets && typeof row.presets === 'object' && !Array.isArray(row.presets) ? row.presets : {}
	return {
		id: String(id),
		name: String(row.name || id),
		body: typeof row.body === 'string' ? row.body : '',
		presets,
	}
}

/**
 * The text a picked template puts in an empty note: its body, else a preset body.
 *
 * @param {object|null} option The picked option.
 * @return {string} The text, '' when the template has none.
 */
export function templateBody(option) {
	if (!option) {
		return ''
	}
	const body = option.body || (option.presets && option.presets.body) || ''
	return typeof body === 'string' ? body : ''
}

/**
 * The note text after a template was picked: the template's text when the
 * note is still empty, else the note unchanged.
 *
 * @param {string} current The note as typed so far.
 * @param {object|null} option The picked option.
 * @return {string} The note.
 */
export function noteAfterTemplate(current, option) {
	const body = templateBody(option)
	if (body === '' || String(current ?? '').trim() !== '') {
		return current
	}
	return body
}

/**
 * A new task's title and deadline after a template was picked. The title is
 * the preset `title`, else the template's name; the deadline is today plus the
 * preset `leadDays`. Each fills only an empty field.
 *
 * @param {{title: string, due: string}} current The form as typed so far (`due` as `YYYY-MM-DD`).
 * @param {object|null} option The picked option.
 * @param {Date} [today] Today, for the deadline.
 * @return {{title: string, due: string}} The form.
 */
export function taskAfterTemplate(current, option, today = new Date()) {
	const next = { title: String(current?.title ?? ''), due: String(current?.due ?? '') }
	if (!option) {
		return next
	}
	const presets = option.presets || {}
	if (next.title.trim() === '') {
		next.title = String(presets.title || option.name || '')
	}
	const days = Number(presets.leadDays)
	if (next.due === '' && presets.leadDays !== undefined && presets.leadDays !== null && presets.leadDays !== '' && Number.isFinite(days)) {
		const due = new Date(today.getFullYear(), today.getMonth(), today.getDate() + Math.round(days))
		const pad = (value) => String(value).padStart(2, '0')
		next.due = `${due.getFullYear()}-${pad(due.getMonth() + 1)}-${pad(due.getDate())}`
	}
	return next
}

/**
 * The query of a template source, its `@objectId` token resolved against the
 * record being worked on.
 *
 * @param {{params?: object}|null} source The template source.
 * @param {string} objectId The record's id.
 * @return {object} The query parameters.
 */
export function templateSourceParams(source, objectId) {
	const params = source && source.params && typeof source.params === 'object' ? source.params : {}
	return resolveFilterTokens(params, { objectId: objectId ? String(objectId) : '' })
}
