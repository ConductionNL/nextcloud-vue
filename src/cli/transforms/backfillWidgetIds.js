/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 */

'use strict'

/** The v2 schema's `widgetEntry.id` pattern. */
const ENTRY_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * Turn a widget key or slot name into a kebab-case id fragment.
 *
 * @param {string} value Raw widget key or slot, e.g. `objectList` or `tab:general`.
 * @return {string} Kebab-case fragment, empty when nothing usable is left.
 */
function toKebab(value) {
	return String(value ?? '')
		.replace(/([a-z0-9])([A-Z])/g, '$1-$2')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
}

/**
 * The id a widget entry would get before de-duplication: its widget key, with
 * the slot in front for every slot other than `body`.
 *
 * @param {object} entry A v2 `widgetEntry`.
 * @return {string} Candidate id matching the schema pattern.
 */
function candidateId(entry) {
	const key = toKebab(entry.widgetKey) || 'widget'
	const slot = toKebab(entry.slot)
	return slot && slot !== 'body' ? `${slot}-${key}` : key
}

/**
 * backfillWidgetIds — give every id-less entry in a page's `widgets[]` a stable,
 * kebab-case `id` (nextcloud-vue change manifest-delta-merge-and-flex-columns 7.3).
 *
 * Under the `delta` merge mode `widgets[]` merges by `id`, so a delta can only
 * patch an entry that has one. This transform is the optional backfill: ids are
 * derived from `widgetKey` (prefixed with the slot outside `body`) and suffixed
 * `-2`, `-3`, ... when taken on the same page. Existing ids are never changed,
 * so the transform is idempotent and a stored delta keeps its targets.
 *
 * @param {object} page A v2 page object (not mutated).
 * @return {{ page: object, count: number, ids: Array<string> }} The page with ids
 *   filled in, how many were added, and the ids added in order.
 */
function backfillWidgetIds(page) {
	if (!page || !Array.isArray(page.widgets)) {
		return { page, count: 0, ids: [] }
	}

	const taken = new Set(page.widgets
		.filter((entry) => entry && typeof entry === 'object' && typeof entry.id === 'string')
		.map((entry) => entry.id))
	const ids = []

	const widgets = page.widgets.map((entry) => {
		if (!entry || typeof entry !== 'object' || Array.isArray(entry) || typeof entry.id === 'string') {
			return entry
		}
		const base = candidateId(entry)
		let id = base
		for (let n = 2; taken.has(id); n++) {
			id = `${base}-${n}`
		}
		if (!ENTRY_ID_PATTERN.test(id)) {
			return entry
		}
		taken.add(id)
		ids.push(id)
		// Put id first so the written manifest reads id, widgetKey, slot, ...
		return { id, ...entry }
	})

	if (ids.length === 0) {
		return { page, count: 0, ids }
	}
	return { page: { ...page, widgets }, count: ids.length, ids }
}

module.exports = { backfillWidgetIds }
