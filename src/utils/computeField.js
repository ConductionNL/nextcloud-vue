/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Computes a manifest field's value from its record, for the `compute` key on
 * detail-card fields and index columns. A field declares how its value is
 * derived instead of a page computing it by hand:
 *
 * - `{ kind: 'duration', from, to, unit }`: the time between two date fields,
 *   in `minutes`, `hours`, `days` (default) or `weeks`. A missing `to` means now.
 * - `{ kind: 'sum', of, field }`: the sum of `field` over the list at `of`
 *   (a related list on the record). Without `field` the list items are summed.
 * - `{ kind: 'count', of }`: the number of items in the list at `of`.
 * - `{ kind: 'map', field, labels, fallback }`: the label for the value at `field`.
 * - `{ kind: 'formula', formula, vars }`: arithmetic over named fields, for
 *   example `{ formula: 'A-B', vars: { A: 'budget', B: 'spent' } }`.
 * - `{ kind: 'band', field, bands }`: the label of the first band whose `min`
 *   the value reaches, bands listed from high to low, for severity bands.
 *
 * Every kind answers `null` when its inputs are missing or unusable, never
 * throws, so a card shows its empty placeholder instead of breaking.
 *
 * @module utils/computeField
 * @spec openspec/changes/computed-fields-and-buckets/specs/computed-fields/spec.md
 */
import { evalFormula } from './evalFormula.js'
import { readPath } from './readPath.js'

const UNIT_MS = {
	minutes: 60 * 1000,
	hours: 60 * 60 * 1000,
	days: 24 * 60 * 60 * 1000,
	weeks: 7 * 24 * 60 * 60 * 1000,
}

/**
 * A finite number from a value, or null.
 *
 * @param {unknown} value The candidate.
 * @return {number|null} The number, or null.
 */
function toNumber(value) {
	if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
		return null
	}
	const number = Number(value)
	return Number.isFinite(number) ? number : null
}

/**
 * A timestamp in milliseconds from a date-like value, or null.
 *
 * @param {unknown} value A Date, a parseable string or a timestamp.
 * @return {number|null} The timestamp, or null.
 */
function toTime(value) {
	if (value === null || value === undefined || value === '') {
		return null
	}
	const time = value instanceof Date ? value.getTime() : new Date(value).getTime()
	return Number.isNaN(time) ? null : time
}

/**
 * The time between two date fields in the requested unit, rounded down.
 *
 * @param {object} record The record.
 * @param {object} spec `from`, `to` and `unit`.
 * @param {Date} now The moment a missing `to` stands for.
 * @return {number|null} The duration, or null.
 */
function duration(record, spec, now) {
	const from = toTime(readPath(record, spec.from))
	const to = spec.to ? toTime(readPath(record, spec.to)) : now.getTime()
	const unit = UNIT_MS[spec.unit] ?? UNIT_MS.days
	if (from === null || to === null) {
		return null
	}
	return Math.floor((to - from) / unit)
}

/**
 * The list at a path, or null when it is not a list.
 *
 * @param {object} record The record.
 * @param {string} path The path of the list.
 * @return {Array|null} The list, or null.
 */
function listAt(record, path) {
	const list = readPath(record, path)
	return Array.isArray(list) ? list : null
}

/**
 * The sum of a field over a related list; items without a number are skipped.
 *
 * @param {object} record The record.
 * @param {object} spec `of` and `field`.
 * @return {number|null} The sum, or null when there is no list.
 */
function sum(record, spec) {
	const list = listAt(record, spec.of)
	if (list === null) {
		return null
	}
	return list.reduce((total, item) => total + (toNumber(spec.field ? readPath(item, spec.field) : item) ?? 0), 0)
}

/**
 * The label for a field's value.
 *
 * @param {object} record The record.
 * @param {object} spec `field`, `labels` and `fallback`.
 * @return {string|null} The label, the fallback, or null.
 */
function mapLabel(record, spec) {
	const value = readPath(record, spec.field)
	const labels = spec.labels ?? {}
	if (value !== null && value !== undefined && Object.hasOwn(labels, String(value))) {
		return labels[String(value)]
	}
	return spec.fallback ?? null
}

/**
 * Arithmetic over named fields of the record.
 *
 * @param {object} record The record.
 * @param {object} spec `formula` and `vars` (name to field path).
 * @return {number|null} The result, or null when a field is not a number.
 */
function formula(record, spec) {
	const vars = {}
	for (const [name, path] of Object.entries(spec.vars ?? {})) {
		const number = toNumber(readPath(record, path))
		if (number === null) {
			return null
		}
		vars[name] = number
	}
	return evalFormula(spec.formula, vars)
}

/**
 * The label of the first band the value reaches.
 *
 * @param {object} record The record.
 * @param {object} spec `field` and `bands` (`{ min, label }`, high to low).
 * @return {string|null} The band's label, or null.
 */
function band(record, spec) {
	const value = toNumber(readPath(record, spec.field))
	if (value === null) {
		return null
	}
	const hit = (spec.bands ?? []).find((entry) => toNumber(entry.min) === null || value >= Number(entry.min))
	return hit ? hit.label : null
}

const KINDS = {
	duration,
	sum,
	count: (record, spec) => listAt(record, spec.of)?.length ?? null,
	map: mapLabel,
	formula,
	band,
}

/**
 * The kinds `compute` accepts, for the manifest validator.
 */
export const COMPUTE_KINDS = Object.keys(KINDS)

/**
 * Compute a field's value from its record.
 *
 * @param {object|null} record The record the field belongs to.
 * @param {object|null} spec The field's `compute` declaration.
 * @param {Date} [now] The moment a duration without `to` ends at.
 * @return {unknown} The computed value, or null.
 */
export function computeField(record, spec, now = new Date()) {
	if (!record || typeof record !== 'object' || !spec || typeof spec !== 'object') {
		return null
	}
	const kind = KINDS[spec.kind]
	return kind ? kind(record, spec, now) : null
}
