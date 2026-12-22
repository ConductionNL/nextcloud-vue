/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { parseDateValue } from './dateVariant.js'

/**
 * How many indicators a row shows before the rest move into the row menu.
 * Four hundred cases are triaged by glancing, and a row of nine icons is not
 * glanceable.
 *
 * @type {number}
 */
export const DEFAULT_ROW_INDICATOR_CAP = 3

/**
 * Read a dotted path off a row without throwing on a missing segment.
 *
 * @param {object} row The row.
 * @param {string} path A dotted path.
 * @return {(Array|object|string|number|boolean|undefined)} The value.
 */
function atPath(row, path) {
	if (!row || typeof path !== 'string' || path === '') {
		return undefined
	}
	return path.split('.').reduce((acc, key) => (acc === null || acc === undefined ? undefined : acc[key]), row)
}

/**
 * The moment an `after` / `before` bound names: `"now"` or a date.
 *
 * @param {unknown} bound The declared bound.
 * @param {Date} now The current moment.
 * @return {Date|null} The moment, or null when the bound is not one.
 */
function boundMoment(bound, now) {
	if (bound === 'now') {
		return now
	}
	// "now+30m", "now-2h", "now+1d": a moment relative to now, so a
	// condition can say "starts within half an hour".
	const relative = typeof bound === 'string' ? /^now([+-])(\d+)([mhd])$/.exec(bound) : null
	if (relative) {
		const unit = { m: 60000, h: 3600000, d: 86400000 }[relative[3]]
		const sign = relative[1] === '-' ? -1 : 1
		return new Date(now.getTime() + sign * Number(relative[2]) * unit)
	}
	return parseDateValue(bound)
}

/**
 * Whether a value is a number below `lt` and above `gt`, each bound optional.
 * An empty value or one that is not a number never holds.
 *
 * @param {unknown} value The field value.
 * @param {{lt?: number, gt?: number}} bounds The bounds.
 * @return {boolean} True when the value lies within the bounds.
 */
function numberWithin(value, bounds) {
	if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
		return false
	}
	const number = Number(value)
	if (!Number.isFinite(number)) {
		return false
	}
	const lt = Number(bounds.lt)
	const gt = Number(bounds.gt)
	return (bounds.lt === undefined || (Number.isFinite(lt) && number < lt))
		&& (bounds.gt === undefined || (Number.isFinite(gt) && number > gt))
}

/**
 * Whether one declared indicator applies to a row.
 *
 * The grammar is deliberately small: `equals`, `in`, a date `after` or
 * `before` a moment (`"now"`, `"now+30m"`/`"now-1d"` or an ISO date), a number `lt` or `gt` a bound,
 * and truthiness when none is given. A condition a reader cannot evaluate in their head is a condition
 * nobody can check against the icon it draws. A date bound applies only to a
 * field holding a readable date.
 *
 * @param {object} indicator The declared indicator.
 * @param {object} row The row.
 * @param {Date} [now] The current moment, for `"now"`.
 * @return {boolean} True when the indicator applies.
 * @spec openspec/specs/cell-config-growth/spec.md#requirement-a-row-indicator-can-compare-a-date
 * @spec openspec/specs/pl4-cell-rules/spec.md#requirement-a-row-condition-can-compare-a-number
 */
export function indicatorApplies(indicator, row, now = new Date()) {
	if (!indicator || typeof indicator !== 'object' || typeof indicator.field !== 'string') {
		return false
	}
	const value = atPath(row, indicator.field)
	if (indicator.after !== undefined || indicator.before !== undefined) {
		const date = parseDateValue(value)
		if (date === null) {
			return false
		}
		const after = indicator.after === undefined ? null : boundMoment(indicator.after, now)
		const before = indicator.before === undefined ? null : boundMoment(indicator.before, now)
		if ((indicator.after !== undefined && after === null) || (indicator.before !== undefined && before === null)) {
			return false
		}
		return (after === null || date.getTime() > after.getTime()) && (before === null || date.getTime() < before.getTime())
	}
	if (indicator.lt !== undefined || indicator.gt !== undefined) {
		return numberWithin(value, indicator)
	}
	if (indicator.equals !== undefined) {
		return value === indicator.equals
	}
	if (Array.isArray(indicator.in)) {
		return indicator.in.includes(value)
	}
	return Boolean(value)
}

/**
 * The text alternative an indicator renders with. An indicator without one is
 * not rendered at all, because an icon with no text is colour and shape alone,
 * which is exactly what this feature exists to avoid.
 *
 * @param {object} indicator The declared indicator.
 * @return {string} The text, or ''.
 */
export function indicatorText(indicator) {
	if (!indicator || typeof indicator !== 'object') {
		return ''
	}
	return typeof indicator.text === 'string' ? indicator.text.trim() : ''
}

/**
 * Resolve the indicators a row shows, and the ones that did not fit.
 *
 * Membership belongs to the page: an indicator renders only when the page
 * declares it and its condition holds on this row. Presentation belongs to the
 * page too, in order: the declared order is the rendered order, and the cap
 * decides where the row stops and the row menu starts. Nothing the record
 * carries adds an indicator the page has not declared.
 *
 * @param {Array<object>} indicators The page's declared indicators, in order.
 * @param {object} row The row.
 * @param {number} [cap] How many render on the row itself.
 * @return {{shown: Array<object>, overflow: Array<object>}}
 */
export function resolveRowIndicators(indicators, row, cap = DEFAULT_ROW_INDICATOR_CAP) {
	const declared = Array.isArray(indicators) ? indicators : []
	const active = declared.filter((indicator) => indicatorText(indicator) !== '' && indicatorApplies(indicator, row))
	const limit = Number.isFinite(cap) && cap >= 0 ? cap : DEFAULT_ROW_INDICATOR_CAP
	return { shown: active.slice(0, limit), overflow: active.slice(limit) }
}
