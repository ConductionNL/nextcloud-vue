/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The sum line under an object list (`content.footerSum`): the sum of a
 * number field over the list, and optionally a weighted sum, where each
 * row's value is multiplied by a weight read off the row or off a related
 * record the list inlined (`extend`). "Open: € 58.700 · gewogen € 24.300".
 *
 * @module utils/listFooterSum
 * @spec openspec/changes/object-list-totals-next-step-links/specs/object-list/spec.md#requirement-an-object-list-can-end-in-a-sum-of-its-rows
 */

import { formatMoney } from './formatMetric.js'
import { readPath } from './readPath.js'

/**
 * Whether `content.footerSum` declares a usable sum.
 *
 * @param {object|null|undefined} config The `footerSum` config.
 * @return {boolean}
 */
export function hasFooterSum(config) {
	return Boolean(config && typeof config === 'object' && typeof config.field === 'string' && config.field !== '')
}

/**
 * A row's weight (`footerSum.weight`), as a fraction. The weight is read from
 * `field` on the row, or, with `path`, from the element of the list at `path`
 * whose fields equal the row's fields named in `match`
 * (`{ path: 'pipeline.stages', match: { name: 'stage' }, field: 'probability' }`:
 * the probability of the lead's stage in its pipeline). Without a match the
 * row's own `fallback` field is read. `scale` divides the value (default
 * 100, for percentages).
 *
 * @param {object} row The row.
 * @param {object} weight The weight config.
 * @return {number} The weight, 0 when none can be read.
 */
export function rowWeight(row, weight) {
	if (!weight || typeof weight !== 'object' || typeof weight.field !== 'string' || weight.field === '') {
		return 0
	}
	let raw
	if (typeof weight.path === 'string' && weight.path !== '') {
		const list = readPath(row, weight.path)
		const match = weight.match && typeof weight.match === 'object' ? weight.match : {}
		if (Array.isArray(list)) {
			const found = list.find((item) => item && typeof item === 'object'
				&& Object.entries(match).every(([key, rowField]) => item[key] !== undefined && item[key] === readPath(row, rowField)))
			raw = found ? found[weight.field] : undefined
		}
	} else {
		raw = readPath(row, weight.field)
	}
	if ((raw === undefined || raw === null || raw === '') && typeof weight.fallback === 'string' && weight.fallback !== '') {
		raw = readPath(row, weight.fallback)
	}
	const num = Number(raw)
	if (raw === undefined || raw === null || raw === '' || !Number.isFinite(num)) {
		return 0
	}
	const scale = Number.isFinite(Number(weight.scale)) && Number(weight.scale) > 0 ? Number(weight.scale) : 100
	return num / scale
}

/**
 * The sum and the weighted sum of the rows' `field`. A row without a number
 * there adds nothing.
 *
 * @param {Array<object>} rows The rows.
 * @param {object} config The `footerSum` config.
 * @return {{sum: number, weighted: number|null}} `weighted` is null without a `weight`.
 */
export function sumRows(rows, config) {
	let sum = 0
	let weighted = 0
	const hasWeight = Boolean(config && config.weight)
	for (const row of Array.isArray(rows) ? rows : []) {
		const value = Number(readPath(row, config.field))
		if (!Number.isFinite(value) || readPath(row, config.field) === null || readPath(row, config.field) === '') {
			continue
		}
		sum += value
		if (hasWeight) {
			weighted += value * rowWeight(row, config.weight)
		}
	}
	return { sum, weighted: hasWeight ? weighted : null }
}

/**
 * An amount in the sum's format: money in the reader's language, rounded to
 * `round` (`100` writes 24.290 as 24.300) when set.
 *
 * @param {number} amount The amount.
 * @param {object} config The `footerSum` config (`currency`, `decimals`, `round`).
 * @param {object|null} [row] A row to read a `currencyField` off.
 * @return {string}
 */
export function formatSumAmount(amount, config, row = null) {
	const step = Number(config.round)
	const rounded = Number.isFinite(step) && step > 0 ? Math.round(amount / step) * step : amount
	return formatMoney(rounded, {
		currency: config.currency,
		currencyField: config.currencyField,
		decimals: Number.isFinite(config.decimals) ? config.decimals : 0,
	}, row, null)
}

/**
 * The sum line: `text` (already translated) with `{sum}` and `{weighted}`
 * filled. Without `text` it reads the plain sum. Empty without rows.
 *
 * @param {Array<object>} rows The rows to sum.
 * @param {object} config The `footerSum` config.
 * @param {string} text The translated template, or ''.
 * @return {string}
 */
export function footerSumLine(rows, config, text) {
	if (!hasFooterSum(config) || !Array.isArray(rows) || rows.length === 0) {
		return ''
	}
	const { sum, weighted } = sumRows(rows, config)
	const first = rows[0]
	const values = {
		sum: formatSumAmount(sum, config, first),
		weighted: weighted === null ? '' : formatSumAmount(weighted, config, first),
	}
	const template = typeof text === 'string' && text !== '' ? text : '{sum}'
	return template.replace(/\{(sum|weighted)\}/g, (match, key) => values[key])
}
