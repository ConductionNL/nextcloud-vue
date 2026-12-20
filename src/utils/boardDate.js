/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * boardDate: the two short time readings the drawn boards put in a table cell.
 *
 * - A date ("5 okt", "30 okt", "14 feb 2024"): day and short month in the
 *   user's language, the year only when it is not the current year.
 * - An age ("4 uur", "1 dag", "3 dagen"): how long something has been
 *   waiting, in hours under a day and in whole calendar days after that.
 *
 * Both read the Nextcloud user LANGUAGE for the month and unit names. A
 * Nextcloud account keeps its locale (date order) apart from its language,
 * and a Dutch reader whose locale was left at the en_US default saw
 * "Feb 14, 2024": the language decides the words, so it decides here, and the
 * locale is only used when it is a region of that same language.
 *
 * @module utils/boardDate
 * @spec openspec/specs/cell-date-age/spec.md
 */

import { getCanonicalLocale, getLanguage, translatePlural as n, translate as t } from '@nextcloud/l10n'
import { parseDateValue } from './dateVariant.js'
import { dateTimeFormat } from './intlCache.js'
import { compareVisibleWhen } from './visibleWhen.js'

const MS_PER_HOUR = 3600000
const MS_PER_DAY = 86400000

/** Variants an age rule may name. `danger` is accepted as an alias of `error`. */
export const AGE_VARIANTS = Object.freeze(['default', 'success', 'warning', 'error'])

/**
 * Read a language or locale tag from an @nextcloud/l10n getter, which throws
 * when Nextcloud has not set one (outside a Nextcloud page, in a test).
 *
 * @param {() => string} getter `getLanguage` or `getCanonicalLocale`.
 * @return {string} The tag with `-` separators, or ''.
 */
function readTag(getter) {
	try {
		return String(getter() || '').replace(/_/g, '-')
	} catch {
		return ''
	}
}

/**
 * The BCP 47 tag the board dates are written in: the user's locale when it is
 * a region of the user's language (`nl-BE` for language `nl`), else the
 * language itself.
 *
 * @return {string|undefined} The tag, or undefined to let Intl choose.
 * @spec openspec/specs/cell-date-age/spec.md#requirement-a-board-date-cell-reads-day-and-short-month-in-the-user-language
 */
export function boardDateLocale() {
	const language = readTag(getLanguage)
	const locale = readTag(getCanonicalLocale)
	const base = (tag) => tag.split('-')[0].toLowerCase()
	if (language && locale && base(language) === base(locale)) {
		return locale
	}
	return language || locale || undefined
}

/**
 * A date in the board's short form: "5 okt", or "14 feb 2024" outside the
 * current year.
 *
 * @param {unknown} value A Date, a timestamp or an ISO string.
 * @param {Date} [now] The reference moment (defaults to the current time).
 * @param {string} [locale] BCP 47 tag (defaults to `boardDateLocale()`).
 * @return {string} The short date, or '' when the value is not a date.
 * @spec openspec/specs/cell-date-age/spec.md#requirement-a-board-date-cell-reads-day-and-short-month-in-the-user-language
 */
export function formatBoardDate(value, now = new Date(), locale = boardDateLocale()) {
	const date = parseDateValue(value)
	if (date === null) {
		return ''
	}
	const options = { day: 'numeric', month: 'short' }
	if (date.getFullYear() !== now.getFullYear()) {
		options.year = 'numeric'
	}
	try {
		return dateTimeFormat(locale, options).format(date)
	} catch {
		return dateTimeFormat(undefined, options).format(date)
	}
}

/**
 * A date with its short weekday, the way an agenda writes it: "wo 7 okt", or
 * "wo 14 feb 2024" outside the current year. With `today` set, today's date
 * reads "Vandaag, wo 7 okt".
 *
 * @param {unknown} value A Date, a timestamp or an ISO string.
 * @param {Date} [now] The reference moment (defaults to the current time).
 * @param {object} [options] Options.
 * @param {boolean} [options.today] Put "Today, " before today's date.
 * @param {string} [options.locale] BCP 47 tag (defaults to `boardDateLocale()`).
 * @return {string} The date, or '' when the value is not a date.
 * @spec openspec/specs/cell-date-age/spec.md#requirement-a-board-date-cell-reads-day-and-short-month-in-the-user-language
 */
export function formatBoardWeekday(value, now = new Date(), options = {}) {
	const date = parseDateValue(value)
	if (date === null) {
		return ''
	}
	const parts = { weekday: 'short', day: 'numeric', month: 'short' }
	if (date.getFullYear() !== now.getFullYear()) {
		parts.year = 'numeric'
	}
	let text
	try {
		text = dateTimeFormat(options.locale || boardDateLocale(), parts).format(date)
	} catch {
		text = dateTimeFormat(undefined, parts).format(date)
	}
	if (options.today === true && ageInDays(date, now) === 0) {
		return t('nextcloud-vue', 'Today, {date}', { date: text })
	}
	return text
}

/**
 * Whole calendar days from the date until `now` (0 today, 1 yesterday), or
 * null when the value is not a date. A future date gives a negative number.
 *
 * @param {unknown} value The date.
 * @param {Date} [now] The reference moment.
 * @return {number|null} The day count.
 * @spec openspec/specs/cell-date-age/spec.md#requirement-an-age-cell-says-how-long-something-has-waited
 */
export function ageInDays(value, now = new Date()) {
	const date = parseDateValue(value)
	if (date === null) {
		return null
	}
	// UTC midnights of the two LOCAL days, so a daylight-saving hour never
	// turns one day into zero or two.
	const start = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
	const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
	return Math.round((today - start) / MS_PER_DAY)
}

/**
 * The time of day the boards write: "09.42" for a Dutch reader, "09:42" for
 * an English one. The separator belongs to the language, so it is one
 * translatable string with two placeholders.
 *
 * @param {Date} date The moment.
 * @return {string} The time of day.
 * @spec openspec/specs/relative-dates/spec.md#requirement-a-relative-date-reads-today-yesterday-then-a-short-date
 */
export function formatTimeOfDay(date) {
	const pad = (v) => String(v).padStart(2, '0')
	return t('nextcloud-vue', '{hours}:{minutes}', { hours: pad(date.getHours()), minutes: pad(date.getMinutes()) })
}

/**
 * A moment the way a list says when something came in: "today" or
 * "yesterday" (with the time of day on request: "vandaag, 09.42"), and from
 * the day before that the board's short date ("5 okt", "14 feb 2024").
 * Tomorrow reads "tomorrow", for a due date. Word and month names follow the
 * user's language through the library's catalogue.
 *
 * @param {unknown} value A Date, a timestamp or an ISO string.
 * @param {object} [options] Options.
 * @param {boolean} [options.withTime] Add the time of day after the day: "today, 09.42".
 * @param {Date} [options.now] The reference moment (defaults to the current time).
 * @return {string} The text, or '' when the value is not a date.
 * @spec openspec/specs/relative-dates/spec.md#requirement-a-relative-date-reads-today-yesterday-then-a-short-date
 */
export function formatRelativeDate(value, options = {}) {
	const now = options.now || new Date()
	const date = parseDateValue(value)
	if (date === null) {
		return ''
	}
	const days = ageInDays(date, now)
	let day
	if (days === 0) {
		day = t('nextcloud-vue', 'today')
	} else if (days === 1) {
		day = t('nextcloud-vue', 'yesterday')
	} else if (days === -1) {
		day = t('nextcloud-vue', 'tomorrow')
	} else {
		day = formatBoardDate(date, now)
	}
	return options.withTime === true ? `${day}, ${formatTimeOfDay(date)}` : day
}

/**
 * A date as a widget row reads it within the week: "Today", "Tomorrow",
 * "Yesterday", a short weekday with the date inside the current ISO week
 * ("Fri 18 Dec") and the board's short date outside it. `today` and `overdue`
 * (a past day) let the cell add `cn-cell--today` / `cn-cell--overdue`.
 *
 * @param {unknown} value A Date, a timestamp or an ISO string.
 * @param {Date} [now] The reference moment.
 * @return {{text: string, iso: string, today: boolean, overdue: boolean}|null} The reading, or null when the value is not a date.
 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md#requirement-empty-cells-are-empty-dates-within-the-week-are-relative
 */
export function formatWeekRelativeDate(value, now = new Date()) {
	const date = parseDateValue(value)
	if (date === null) {
		return null
	}
	const days = ageInDays(date, now)
	let text
	if (days === 0) {
		text = t('nextcloud-vue', 'Today')
	} else if (days === -1) {
		text = t('nextcloud-vue', 'Tomorrow')
	} else if (days === 1) {
		text = t('nextcloud-vue', 'Yesterday')
	} else if (Math.abs(days) < 7 && isoWeek(date) === isoWeek(now)) {
		text = formatBoardWeekday(date, now)
	} else {
		text = formatBoardDate(date, now)
	}
	return { text, iso: date.toISOString(), today: days === 0, overdue: days > 0 }
}

/**
 * How long ago a past moment was, as people say it: "just now", "10 min ago",
 * "2 hours ago", then "this morning", "this afternoon" or "this evening" for
 * the rest of today, "yesterday", the weekday for two to six days back
 * ("Friday") and the board's short date after that. A future moment reads as
 * `formatRelativeDate` does.
 *
 * @param {unknown} value The moment.
 * @param {Date} [now] The reference moment.
 * @return {string} The text, or '' when the value is not a date.
 * @spec openspec/specs/relative-ago-formatter/spec.md#requirement-a-template-reads-a-past-moment-as-how-long-ago-it-was
 */
export function formatAgo(value, now = new Date()) {
	const date = parseDateValue(value)
	if (date === null) {
		return ''
	}
	const elapsed = now.getTime() - date.getTime()
	if (elapsed < 0) {
		return formatRelativeDate(date, { now })
	}
	const minutes = Math.floor(elapsed / 60000)
	if (minutes < 1) {
		return t('nextcloud-vue', 'just now')
	}
	if (minutes < 60) {
		return n('nextcloud-vue', '{count} min ago', '{count} min ago', minutes, { count: minutes })
	}
	if (minutes < 180) {
		const hours = Math.floor(minutes / 60)
		return n('nextcloud-vue', '{count} hour ago', '{count} hours ago', hours, { count: hours })
	}
	const days = ageInDays(date, now)
	if (days === 0) {
		const hour = date.getHours()
		if (hour < 12) {
			return t('nextcloud-vue', 'this morning')
		}
		return hour < 18 ? t('nextcloud-vue', 'this afternoon') : t('nextcloud-vue', 'this evening')
	}
	if (days === 1) {
		return t('nextcloud-vue', 'yesterday')
	}
	if (days < 7) {
		try {
			return dateTimeFormat(boardDateLocale(), { weekday: 'long' }).format(date)
		} catch {
			return dateTimeFormat(undefined, { weekday: 'long' }).format(date)
		}
	}
	return formatBoardDate(date, now)
}

/**
 * When a coming moment is due, as a call list says it: the time of day for
 * today ("13.00" in Dutch, also when it has just passed), "tomorrow", the weekday for
 * two to six days ahead ("Wednesday"), and the board's short date for any
 * other day; yesterday reads "yesterday".
 *
 * @param {unknown} value The moment.
 * @param {Date} [now] The reference moment.
 * @return {string} The text, or '' when the value is not a date.
 * @spec openspec/specs/soon-date-format/spec.md#requirement-a-template-reads-a-coming-moment-as-when-it-is-due
 */
export function formatSoon(value, now = new Date()) {
	const date = parseDateValue(value)
	if (date === null) {
		return ''
	}
	const days = ageInDays(date, now)
	if (days === 0) {
		return formatTimeOfDay(date)
	}
	if (days === -1 || days === 1) {
		return formatRelativeDate(date, { now })
	}
	if (days <= -2 && days >= -6) {
		try {
			return dateTimeFormat(boardDateLocale(), { weekday: 'long' }).format(date)
		} catch {
			return dateTimeFormat(undefined, { weekday: 'long' }).format(date)
		}
	}
	return formatBoardDate(date, now)
}

/**
 * The ISO 8601 week number of a date: weeks start on Monday and week 1 holds
 * the year's first Thursday.
 *
 * @param {Date} date The date.
 * @return {number} The week, 1 to 53.
 * @spec openspec/specs/description-today-week/spec.md#requirement-a-template-can-name-a-dates-week-and-a-dashboard-description-can-read-today
 */
export function isoWeek(date) {
	const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
	const weekday = day.getUTCDay() || 7
	day.setUTCDate(day.getUTCDate() + 4 - weekday)
	const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1)
	return Math.ceil(((day.getTime() - yearStart) / MS_PER_DAY + 1) / 7)
}

/**
 * How long something has waited: "4 uur" under 24 hours (at least 1), else
 * "1 dag" / "3 dagen" in whole calendar days. Plural forms come from the
 * library's own catalogue (`nextcloud-vue`). A date in the future reads as
 * waiting no time: "0 hours".
 *
 * @param {unknown} value The moment the wait started.
 * @param {Date} [now] The reference moment.
 * @return {string} The age, or '' when the value is not a date.
 * @spec openspec/specs/cell-date-age/spec.md#requirement-an-age-cell-says-how-long-something-has-waited
 */
export function formatAge(value, now = new Date()) {
	const date = parseDateValue(value)
	if (date === null) {
		return ''
	}
	const elapsed = now.getTime() - date.getTime()
	if (elapsed < MS_PER_DAY) {
		const hours = elapsed <= 0 ? 0 : Math.max(1, Math.floor(elapsed / MS_PER_HOUR))
		return n('nextcloud-vue', '%n hour', '%n hours', hours)
	}
	const days = shownAgeDays(date, now)
	return n('nextcloud-vue', '%n day', '%n days', days)
}

/**
 * The number of days an age cell shows: 0 under 24 hours (the cell then reads
 * hours), else the whole calendar days, at least 1. The threshold rules
 * compare against this number, so the colour always agrees with the text.
 *
 * @param {unknown} value The moment the wait started.
 * @param {Date} [now] The reference moment.
 * @return {number|null} The day count, or null when the value is not a date.
 * @spec openspec/specs/cell-date-age/spec.md#requirement-an-age-cell-turns-red-past-its-threshold
 */
export function shownAgeDays(value, now = new Date()) {
	const date = parseDateValue(value)
	if (date === null) {
		return null
	}
	if (now.getTime() - date.getTime() < MS_PER_DAY) {
		return 0
	}
	return Math.max(1, ageInDays(date, now))
}

/**
 * The variant of the first `variantWhen` rule the age in days matches, or ''
 * when none does. Same rule shape as the `date` widget (`{ op, value,
 * variant }`, first match wins), compared against the number of days the cell
 * shows (`shownAgeDays`): `[{ op: "gte", value: 3, variant: "error" }]` turns a wait of three
 * days or more red.
 *
 * @param {unknown} value The moment the wait started.
 * @param {Array<{op: string, value: number, variant: string}>} rules The rules.
 * @param {Date} [now] The reference moment.
 * @return {string} `success | warning | error | default`, or ''.
 * @spec openspec/specs/cell-date-age/spec.md#requirement-an-age-cell-turns-red-past-its-threshold
 */
export function resolveAgeVariant(value, rules, now = new Date()) {
	if (!Array.isArray(rules) || rules.length === 0) {
		return ''
	}
	const days = shownAgeDays(value, now)
	if (days === null) {
		return ''
	}
	for (const rule of rules) {
		if (!rule || typeof rule !== 'object') {
			continue
		}
		if (compareVisibleWhen(days, rule.op || 'eq', rule.value) === true) {
			const variant = rule.variant === 'danger' ? 'error' : rule.variant
			return AGE_VARIANTS.includes(variant) ? variant : ''
		}
	}
	return ''
}
