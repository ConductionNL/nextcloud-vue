/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A record template can hold a date relative to the day it is applied
 * ("termijn 2 werkdagen"): `@today`, `@today±Nd` (calendar days) or
 * `@today±Nwd` (working days, Monday to Friday). The create dialog turns it
 * into a date when the template is picked.
 *
 * @spec openspec/specs/form-dialog/spec.md#requirement-a-record-template-can-hold-a-date-relative-to-today
 */

/** `@today`, `@today+2d`, `@today-1d`, `@today+2wd`. */
export const TEMPLATE_DATE_TOKEN = /^@today(?:([+-]\d+)(d|wd))?$/

/**
 * Whether a template value is a relative date token.
 *
 * @param {unknown} value A template value.
 * @return {boolean} True for `@today`, `@today±Nd` and `@today±Nwd`.
 */
export function isTemplateDateToken(value) {
	return typeof value === 'string' && TEMPLATE_DATE_TOKEN.test(value)
}

/**
 * The moment a relative date token stands for, counted from `now`. The time
 * of day is kept, so "2 working days" from Thursday 10:00 is Monday 10:00.
 * A working-day count skips Saturdays and Sundays; counting from a weekend
 * day, the first working day reached is day one.
 *
 * @param {unknown} value The token.
 * @param {Date} [now] The moment to count from.
 * @return {Date|null} The moment, or null when `value` is no relative date token.
 */
export function resolveTemplateDate(value, now = new Date()) {
	const match = typeof value === 'string' ? TEMPLATE_DATE_TOKEN.exec(value) : null
	if (!match) {
		return null
	}
	const date = new Date(now.getTime())
	const count = Number(match[1] || 0)
	if (match[2] !== 'wd') {
		date.setDate(date.getDate() + count)
		return date
	}
	const step = count < 0 ? -1 : 1
	let left = Math.abs(count)
	while (left > 0) {
		date.setDate(date.getDate() + step)
		const day = date.getDay()
		if (day !== 0 && day !== 6) {
			left--
		}
	}
	return date
}
