/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 */

/**
 * Turn the sidebar's active filters into a named source's loader arguments.
 *
 * WHY A DECLARED MAP AND NOT A PASS-THROUGH. The sidebar speaks in schema
 * property names and arrays of chosen values. A source's endpoint speaks in
 * its own named arguments, and some of them are not one-to-one: a due window
 * is ONE sidebar field and TWO arguments (`dueAfter`, `dueBefore`). Handing
 * the raw filter map to the loader would send `dueAt=[a,b]`, which the inbox
 * neither knows nor refuses. It would answer the unfiltered list, and the
 * page would look filtered.
 *
 * WHY AN UNDECLARED FIELD IS LOUD. A filter with no mapping is a control
 * somebody put on screen that cannot narrow anything. That is the one
 * outcome worth a console error: it is invisible in the UI, because a filter
 * that does nothing renders exactly like one that matched everything.
 *
 * @spec openspec/changes/cn-task-search-fields/specs/cn-task-search-fields/spec.md
 */

/**
 * Whether a chosen value is worth sending.
 *
 * @param {unknown} value One value from the sidebar.
 *
 * @return {boolean} True when it narrows anything.
 */
function isMeaningful(value) {
	return value !== undefined && value !== null && String(value).trim() !== ''
}

/**
 * The chosen values for one field, as a flat array of strings.
 *
 * The sidebar emits an array for a multi-select and a bare value for the
 * single-valued controls, so both shapes arrive here.
 *
 * @param {unknown} raw The active filter entry.
 *
 * @return {Array<string>} The chosen values, empties dropped.
 */
function chosenValues(raw) {
	const list = Array.isArray(raw) ? raw : [raw]
	return list
		.map((value) => ((value && typeof value === 'object' && 'id' in value) ? value.id : value))
		.filter(isMeaningful)
		.map((value) => String(value))
}

/**
 * The two query parameters a range declaration names, or null when it is not a range.
 *
 * A range is written `{ range: ['dateFrom', 'dateTo'] }` or, naming each bound,
 * `{ from: { param: 'dateFrom' }, to: { param: 'dateTo' } }`. Either bound may
 * be left out of the second form: that bound is then never sent.
 *
 * @param {object|null} declaration One `searchFields` entry.
 *
 * @return {Array<string|null>|null} `[fromParam, toParam]`, or null.
 */
export function rangeBounds(declaration) {
	if (!declaration || typeof declaration !== 'object') {
		return null
	}
	if (Array.isArray(declaration.range)) {
		return [declaration.range[0] || null, declaration.range[1] || null]
	}
	const named = (bound) => (bound && typeof bound === 'object' && typeof bound.param === 'string' && bound.param !== '' ? bound.param : null)
	const fromParam = named(declaration.from)
	const toParam = named(declaration.to)
	return fromParam || toParam ? [fromParam, toParam] : null
}

/**
 * One field's contribution to the loader config.
 *
 * @param {string} key The sidebar field key.
 * @param {object} declaration The field's mapping declaration.
 * @param {unknown} raw The active filter entry for this field.
 *
 * @return {object} The arguments this field adds, possibly empty.
 */
function fieldParams(key, declaration, raw) {
	// A range is the one field that is TWO arguments. Its value is the
	// `{ from, to }` CnDateRangePicker emits, or a two-element array; either
	// half may be absent, and an open-ended window is a legitimate question.
	const bounds = rangeBounds(declaration)
	if (bounds) {
		const [fromParam, toParam] = bounds
		const value = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : null
		const from = value ? value.from : (Array.isArray(raw) ? raw[0] : null)
		const to = value ? value.to : (Array.isArray(raw) ? raw[1] : null)
		const out = {}
		if (fromParam && isMeaningful(from)) {
			out[fromParam] = String(from)
		}
		if (toParam && isMeaningful(to)) {
			out[toParam] = String(to)
		}
		return out
	}

	const values = chosenValues(raw)
	if (values.length === 0) {
		return {}
	}

	const param = declaration.param || key

	// 🔴 A SINGLE-VALUED ARGUMENT TAKES THE FIRST CHOICE, NOT THE LAST.
	// `priority` and `objectUuid` are one value on the wire. Joining two into
	// a comma string would make the endpoint match a priority nobody has.
	if (declaration.single === true) {
		return { [param]: values[0] }
	}

	if (typeof declaration.join === 'string') {
		return { [param]: values.join(declaration.join) }
	}

	return { [param]: values }
}

/**
 * Map the sidebar's active filters onto a source's loader arguments.
 *
 * @param {object|null} searchFields The source's `searchFields` declaration,
 *   keyed by the sidebar field name. Each entry is one of
 *   `{ param, single }`, `{ param, join }`, `{ range: [fromParam, toParam] }` or
 *   `{ from: { param }, to: { param } }`.
 * @param {object|null} activeFilters The sidebar's `{ key: values }` map.
 * @param {string} [sourceName] The source name, for the console error.
 *
 * @return {object} The loader arguments. Empty when nothing is chosen.
 */
export function searchFieldParams(searchFields, activeFilters, sourceName = '') {
	if (!activeFilters || typeof activeFilters !== 'object') {
		return {}
	}

	const declarations = (searchFields && typeof searchFields === 'object') ? searchFields : {}
	const out = {}

	for (const [key, raw] of Object.entries(activeFilters)) {
		const declaration = declarations[key]
		if (!declaration) {
			// Only an ACTIVE undeclared field is worth saying out loud: an
			// empty one narrows nothing either way, and warning on every
			// render would bury the case that matters.
			if (chosenValues(raw).length > 0 || (raw && typeof raw === 'object' && (raw.from || raw.to))) {
				// eslint-disable-next-line no-console
				console.error(`[CnIndexPage] entitySource "${sourceName}" has no inbox argument for the filter "${key}". The control is on screen and cannot narrow anything; declare it in the source's searchFields or take it off the sidebar.`)
			}
			continue
		}

		Object.assign(out, fieldParams(key, declaration, raw))
	}

	return out
}

/**
 * A bound's value as a moment to compare, or null when it is not one.
 *
 * @param {unknown} value A resolved bound (`2026-11-10`, an ISO timestamp, a number).
 * @return {number|null} Milliseconds, or null.
 */
function boundMoment(value) {
	if (typeof value === 'number' && Number.isFinite(value)) {
		return value
	}
	if (typeof value !== 'string' || value === '') {
		return null
	}
	const parsed = Date.parse(value)
	return Number.isNaN(parsed) ? null : parsed
}

/**
 * Narrow a field's range WITHIN the active lens instead of over it.
 *
 * A lens ("Due this week": `dueAfter` today, `dueBefore` today + 7 days) and
 * a field with a declared `range` (`dueAt: { range: ['dueAfter',
 * 'dueBefore'] }`, set by the page's default "Due by" window) write the same
 * two arguments. Merged one over the other, the field's month replaced the
 * lens's week, so the lens counted 5 and listed 8 (dossiq#5393). Where both
 * set a declared range bound, the result is their intersection: the later
 * lower bound and the earlier upper bound. A bound that does not read as a
 * moment keeps the old rule, the field wins.
 *
 * @param {object} lens The active lens's filter, tokens resolved.
 * @param {object} fields The field arguments from `searchFieldParams`, tokens resolved.
 * @param {object|null} searchFields The source's `searchFields` declaration.
 * @return {object} The field arguments, with each colliding range bound narrowed.
 * @spec openspec/specs/pl4-board-card-actions/spec.md#requirement-an-endpoint-source-takes-declared-filters
 */
export function narrowRangesWithinLens(lens, fields, searchFields) {
	if (!lens || !fields || !searchFields || typeof searchFields !== 'object') {
		return fields || {}
	}
	const out = { ...fields }
	for (const declaration of Object.values(searchFields)) {
		const range = rangeBounds(declaration)
		if (!range) {
			continue
		}
		range.forEach((param, index) => {
			if (!param || !(param in lens) || !(param in out)) {
				return
			}
			const lensAt = boundMoment(lens[param])
			const fieldAt = boundMoment(out[param])
			if (lensAt === null || fieldAt === null) {
				return
			}
			// index 0 is the lower bound (keep the later), 1 the upper (keep the earlier).
			const keepLens = index === 0 ? lensAt > fieldAt : lensAt < fieldAt
			if (keepLens) {
				out[param] = lens[param]
			}
		})
	}
	return out
}
