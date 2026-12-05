import { translatePlural as n, translate as t } from '@nextcloud/l10n'
import { formatRelativeDate } from './boardDate.js'
import { formatMoney } from './formatMetric.js'
import { dateTimeFormat, relativeTimeFormat } from './intlCache.js'
import { parseDuration } from './isoDuration.js'
import { userDisplayName } from './userDisplayName.js'

/**
 * @file Built-in formatters merged into the `cnFormatters` registry
 * `CnAppRoot` provides to descendants.
 *
 * Resolution order (in `CnCellRenderer`):
 *   1. Consumer-registered `formatters[id]` (passed to CnAppRoot).
 *   2. Built-in `BUILT_IN_FORMATTERS[id]` from this file.
 *   3. Schema-type-aware rendering.
 *   4. Plain `formatValue()` fallback.
 *
 * Consumer formatters win (CnAppRoot spreads
 * `{ ...BUILT_IN_FORMATTERS, ...props.formatters }`).
 *
 * A formatter is invoked as `fn(value, row, property, options)` — `options`
 * is the column's declarative `formatterOptions` map (undefined when the
 * column declares none), so config-driven formatters (`currency`,
 * `conditionalPhrase`) work without one registry function per configuration.
 * The fourth argument is additive: pre-existing three-argument formatters
 * are unaffected.
 *
 * Every built-in MUST be safe against null / empty / non-parseable
 * inputs — the contract is "return the original value (or empty
 * string) rather than throw".
 */

/**
 * Parse a value that's meant to be a date — accepts a `Date` instance,
 * an ISO/parseable string, or a numeric timestamp.
 *
 * @param {Date|string|number|null|undefined} value The candidate date value.
 * @return {Date|null} A `Date` instance, or `null` if the input is null/empty/unparseable.
 */
function toDate(value) {
	if (value === null || value === undefined || value === '') {
		return null
	}
	if (value instanceof Date) {
		return Number.isNaN(value.getTime()) ? null : value
	}
	const d = new Date(value)
	return Number.isNaN(d.getTime()) ? null : d
}

/**
 * Locale-formatted date (no time). Backed by `Intl.DateTimeFormat`
 * (`dateStyle: 'medium'`) using the user-agent locale.
 *
 * @param {unknown} value A `Date`, parseable date string, or timestamp.
 * @return {string} Formatted date, or `''` for null/empty, or `String(value)` for unparseable.
 */
export function formatDate(value) {
	if (value === null || value === undefined || value === '') {
		return ''
	}
	const d = toDate(value)
	if (!d) {
		return String(value)
	}
	return dateTimeFormat(undefined, { dateStyle: 'medium' }).format(d)
}

/**
 * Locale-formatted date + time. Backed by `Intl.DateTimeFormat`
 * (`dateStyle: 'medium'`, `timeStyle: 'short'`).
 *
 * @param {unknown} value A `Date`, parseable date string, or timestamp.
 * @return {string} Formatted date + time, or `''` for null/empty, or `String(value)` for unparseable.
 */
export function formatDateTime(value) {
	if (value === null || value === undefined || value === '') {
		return ''
	}
	const d = toDate(value)
	if (!d) {
		return String(value)
	}
	return dateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(d)
}

/**
 * Relative time ("3 days ago") via `Intl.RelativeTimeFormat`.
 * Picks the coarsest unit whose absolute delta exceeds one unit,
 * down to minutes (anything sub-minute clamps to "now"/seconds).
 *
 * @param {unknown} value A `Date`, parseable date string, or timestamp.
 * @return {string} Relative phrasing, or `''` for null/empty, or `String(value)` for unparseable.
 */
export function formatRelativeTime(value) {
	if (value === null || value === undefined || value === '') {
		return ''
	}
	const d = toDate(value)
	if (!d) {
		return String(value)
	}
	const diffMs = d.getTime() - Date.now()
	const rtf = relativeTimeFormat(undefined, { numeric: 'auto' })
	const units = [
		['year', 31536000000],
		['month', 2592000000],
		['week', 604800000],
		['day', 86400000],
		['hour', 3600000],
		['minute', 60000],
	]
	for (const [unit, ms] of units) {
		if (Math.abs(diffMs) >= ms || unit === 'minute') {
			return rtf.format(Math.round(diffMs / ms), unit)
		}
	}
	return rtf.format(0, 'second')
}

/**
 * Whole-day difference between a date value and today, comparing
 * date-only (both clamped to local midnight) so a due date later today
 * still counts as "today", not "in 0.4 days".
 *
 * @param {Date} d The parsed date.
 * @return {number} Signed day count: positive = future, negative = past, 0 = today.
 */
function dayDiffFromToday(d) {
	const target = new Date(d)
	target.setHours(0, 0, 0, 0)
	const today = new Date()
	today.setHours(0, 0, 0, 0)
	return Math.round((target.getTime() - today.getTime()) / 86400000)
}

/**
 * Future-oriented deadline formatter (`daysUntil` registry key), i18n'd
 * through the library's own translation slug (`nextcloud-vue`):
 * a future date renders "N days remaining", today renders "Due today",
 * and a past date renders "N days overdue". Day counts are plural-aware
 * via `translatePlural`.
 *
 * Null-safe per the built-in-formatter contract: `''` for null/empty,
 * `String(value)` for unparseable input — never throws.
 *
 * @param {unknown} value A `Date`, parseable date string, or timestamp.
 * @return {string} The relative-day phrasing (or ''/original on bad input).
 */
export function formatDaysUntil(value) {
	if (value === null || value === undefined || value === '') {
		return ''
	}
	const d = toDate(value)
	if (!d) {
		return String(value)
	}
	const days = dayDiffFromToday(d)
	if (days === 0) {
		return t('nextcloud-vue', 'Due today')
	}
	if (days > 0) {
		return n('nextcloud-vue', '{count} day remaining', '{count} days remaining', days, { count: days })
	}
	const overdue = Math.abs(days)
	return n('nextcloud-vue', '{count} day overdue', '{count} days overdue', overdue, { count: overdue })
}

/**
 * Elapsed-time formatter (`daysSince` registry key), i18n'd through the
 * library's own translation slug (`nextcloud-vue`) in the Nextcloud user
 * language. Whole calendar days, read as a running phrase so it sits after a
 * title or in a meta line: today renders "today", one day back renders
 * "yesterday", further back renders "N days ago". A (nonsensical but
 * harmless) future date renders "tomorrow" or "in N days". Day counts are
 * plural-aware via `translatePlural`.
 *
 * Null-safe per the built-in-formatter contract: `''` for null/empty,
 * `String(value)` for unparseable input, never throws.
 *
 * @param {unknown} value A `Date`, parseable date string, or timestamp.
 * @return {string} The relative-day phrasing (or ''/original on bad input).
 */
export function formatDaysSince(value) {
	if (value === null || value === undefined || value === '') {
		return ''
	}
	const d = toDate(value)
	if (!d) {
		return String(value)
	}
	const days = dayDiffFromToday(d)
	if (days === 0) {
		return t('nextcloud-vue', 'today')
	}
	if (days === -1) {
		return t('nextcloud-vue', 'yesterday')
	}
	if (days === 1) {
		return t('nextcloud-vue', 'tomorrow')
	}
	if (days < 0) {
		const ago = Math.abs(days)
		return n('nextcloud-vue', '{count} day ago', '{count} days ago', ago, { count: ago })
	}
	return n('nextcloud-vue', 'in {count} day', 'in {count} days', days, { count: days })
}

/**
 * Relative-date formatter (`relativeDate` registry key): "today", "yesterday",
 * then the board's short date ("5 okt"). The column's `formatterOptions` may set
 * `time: true` to add the time of day after the day ("vandaag, 09.42").
 *
 * Null-safe per the built-in-formatter contract: `''` for null/empty,
 * `String(value)` for unparseable input, never throws.
 *
 * @param {unknown} value A `Date`, parseable date string, or timestamp.
 * @param {object} [_row] The full row (unused).
 * @param {object} [_property] The schema property (unused).
 * @param {{time?: boolean}} [options] The column's `formatterOptions`.
 * @return {string} The relative-day phrasing (or ''/original on bad input).
 * @spec openspec/changes/screens-relative-dates/specs/relative-dates/spec.md#requirement-a-relative-date-reads-today-yesterday-then-a-short-date
 */
export function formatRelativeDay(value, _row, _property, options) {
	if (value === null || value === undefined || value === '') {
		return ''
	}
	const text = formatRelativeDate(value, { withTime: options?.time === true })
	return text === '' ? String(value) : text
}

/**
 * Currency formatter (`currency` registry key) via `Intl.NumberFormat`.
 * Defaults to EUR; the column's `formatterOptions` may set `currency`
 * (ISO-4217 code, guarded by `safeCurrencyCode` so an invalid code can
 * never throw a `RangeError`) and `decimals` (default 2).
 *
 * Null-safe per the built-in-formatter contract: `''` for null/empty,
 * `String(value)` for non-numeric input — never throws.
 *
 * @param {unknown} value A numeric value (or numeric string).
 * @param {object} [row] The full row, for `currencyField`.
 * @param {object} [_property] The schema property (unused).
 * @param {{currency?: string, currencyField?: string, decimals?: number}} [options] The column's `formatterOptions`.
 * @return {string} The locale currency string (or ''/original on bad input).
 */
export function formatCurrency(value, row, _property, options) {
	if (value === null || value === undefined || value === '') {
		return ''
	}
	const num = Number(value)
	if (!Number.isFinite(num)) {
		return String(value)
	}
	return formatMoney(num, options || {}, row)
}

/**
 * Sign/zero-based phrase selector (`conditionalPhrase` registry key) —
 * generalizes `daysUntil` to ANY numeric field: the column's
 * `formatterOptions` supply pre-translated `{ negative, zero, positive }`
 * phrases and the matching one renders with `{n}` replaced by the ABSOLUTE
 * value (so "{n} days overdue" reads naturally for -3). Phrases are
 * consumer-provided strings — apps translate them before declaring the
 * column, keeping i18n in the app layer.
 *
 * Null-safe per the built-in-formatter contract: `''` for null/empty,
 * `String(value)` for non-numeric input or when the selected phrase is
 * missing — never throws.
 *
 * @param {unknown} value A numeric value (or numeric string).
 * @param {object} [_row] The full row (unused).
 * @param {object} [_property] The schema property (unused).
 * @param {{negative?: string, zero?: string, positive?: string}} [options] The column's `formatterOptions`.
 * @return {string} The selected phrase with `{n}` substituted (or ''/original on bad input).
 */
export function formatConditionalPhrase(value, _row, _property, options) {
	if (value === null || value === undefined || value === '') {
		return ''
	}
	const num = Number(value)
	if (!Number.isFinite(num)) {
		return String(value)
	}
	const opts = options || {}
	const phrase = num < 0 ? opts.negative : (num > 0 ? opts.positive : opts.zero)
	if (typeof phrase !== 'string' || phrase === '') {
		return String(value)
	}
	return phrase.replace(/\{n\}/g, String(Math.abs(num)))
}

/**
 * Read a value that may be a collection SERIALISED as JSON back into the
 * collection itself. OpenRegister hands a stringified array back for some
 * property types (and an app's own import path may persist one), which
 * `formatCount` would otherwise report as a single entry.
 *
 * Only `[`/`{`-leading strings are tried, so an ordinary text value never pays
 * for a parse attempt, and a string that merely looks like JSON but isn't falls
 * back to being one entry.
 *
 * @param {unknown} value The raw cell value.
 * @return {unknown} The parsed collection, or `value` unchanged.
 */
function parseCollection(value) {
	if (typeof value !== 'string') {
		return value
	}
	const trimmed = value.trim()
	if (trimmed[0] !== '[' && trimmed[0] !== '{') {
		return value
	}
	try {
		const parsed = JSON.parse(trimmed)
		return (parsed !== null && typeof parsed === 'object') ? parsed : value
	} catch {
		return value
	}
}

/**
 * Entry-count summariser (`count` registry key) — renders a collection-valued
 * cell as "5 frames" instead of the truncated JSON blob `formatValue` would
 * produce. Counts array entries or object keys; a PRESENT scalar counts as 1.
 * The column's `formatterOptions` supply pre-translated
 * `{ singular, plural, zero }` phrases with `{n}` substituted, following the
 * `conditionalPhrase` convention of keeping i18n in the app layer. Without
 * phrases it renders the bare count.
 *
 * Null-safe per the built-in-formatter contract: `zero` (or `''`) for
 * null/empty — never throws.
 *
 * @param {unknown} value An array, object, JSON-encoded collection, or scalar.
 * @param {object} [_row] The full row (unused).
 * @param {object} [_property] The schema property (unused).
 * @param {{singular?: string, plural?: string, zero?: string}} [options] The column's `formatterOptions`.
 * @return {string} The selected phrase with `{n}` substituted, or the bare count.
 */
export function formatCount(value, _row, _property, options) {
	const opts = options || {}
	const zero = typeof opts.zero === 'string' ? opts.zero : ''
	// Every EMPTY value takes the zero phrase, not just null/''. `0` and `false`
	// used to fall through to the scalar branch and count as one entry, so a
	// column over a `0` rendered "1 retry" — the singular of a thing that isn't
	// there.
	if (value === null || value === undefined || value === '' || value === 0 || value === false) {
		return zero
	}
	const collection = parseCollection(value)
	let n
	if (Array.isArray(collection)) {
		n = collection.length
	} else if (typeof collection === 'object') {
		n = Object.keys(collection).length
	} else {
		n = 1
	}
	if (n === 0) {
		return zero
	}
	const phrase = n === 1 ? (opts.singular ?? opts.plural) : (opts.plural ?? opts.singular)
	if (typeof phrase !== 'string' || phrase === '') {
		return String(n)
	}
	return phrase.replace(/\{n\}/g, String(n))
}

/**
 * The seven stored connection status values and their English source labels.
 *
 * The label is translated on each call, not here. A module-level `t()` runs
 * before the catalogue is registered and would freeze every label in English.
 */
const CONNECTION_STATUS_LABELS = {
	configured: 'Configured',
	limited: 'Limited',
	unconfigured: 'Not configured',
	simulated: 'Simulated',
	disabled: 'Switched off',
	unavailable: 'Not available',
	error: 'Error',
}

/**
 * The short labels `formatterOptions.short` draws (board DqInstellingen
 * "Aan / Uit / Fout"): a connection that works in some form is on, one that
 * does not run is off, and a failing one is an error.
 */
const CONNECTION_STATUS_SHORT_LABELS = {
	configured: 'On',
	limited: 'On',
	simulated: 'On',
	unconfigured: 'Off',
	disabled: 'Off',
	unavailable: 'Off',
	error: 'Error',
}

/**
 * Connection status formatter (`connectionStatus` registry key) for the
 * fleet connection registry. Renders one of the seven stored status values
 * as its translated label through the library's own slug (`nextcloud-vue`).
 * With `formatterOptions.short` it renders the board's three short labels
 * instead: On (configured, limited, simulated), Off (not configured,
 * switched off, not available) and Error.
 *
 * An unknown value passes through unchanged, so a status added later still
 * shows as its raw value instead of an empty cell. Null and undefined render
 * as `''`. Never throws.
 *
 * @param {unknown} value The stored status value.
 * @param {object} [row] The row (unused).
 * @param {object} [property] The column's property (unused).
 * @param {{short?: boolean}} [options] The column's `formatterOptions`.
 * @return {string} The translated label, or the value itself when it is not one of the seven.
 */
export function formatConnectionStatus(value, row, property, options) {
	if (value === null || value === undefined) {
		return ''
	}
	const labels = options && options.short === true ? CONNECTION_STATUS_SHORT_LABELS : CONNECTION_STATUS_LABELS
	const label = Object.hasOwn(labels, value) ? labels[value] : null
	return label ? t('nextcloud-vue', label) : String(value)
}

/**
 * Connection settings label formatter (`connectionSettingsLabel` registry
 * key). Renders "Open settings" when the row's `settingsUrl` is a non-empty
 * string, and `''` otherwise. Paired with the built-in `link` cell widget, an
 * empty label and href fall through to plain empty text, so a connection with
 * no settings section offers nothing to click.
 *
 * @param {unknown} value The row's `settingsUrl`.
 * @return {string} The translated link text, or `''`.
 */
export function formatConnectionSettingsLabel(value) {
	return typeof value === 'string' && value !== ''
		? t('nextcloud-vue', 'Open settings')
		: ''
}

/**
 * Show a value with all but its last characters replaced by `*`, as the facts
 * widget's `masked` format does: an IBAN or a BSN reads `*****4567`.
 *
 * DISPLAY ONLY, NOT ACCESS CONTROL. The full value is still in the row the
 * page received; a reader with the browser's developer tools can read it.
 * A value the reader must not have belongs hidden in OpenRegister (property
 * authorization), not masked here.
 *
 * The column's `formatterOptions.visible` sets how many characters stay
 * (default 4); at most five `*` are drawn, so the length does not leak.
 * Null-safe: `''` for null or empty.
 *
 * @param {unknown} value The value.
 * @param {object} [_row] The full row (unused).
 * @param {object} [_property] The schema property (unused).
 * @param {{visible?: number}} [options] The column's `formatterOptions`.
 * @return {string} The masked value.
 * @spec openspec/changes/masked-formatter-max-aggregate/specs/index-page/spec.md#requirement-a-column-can-mask-its-value-for-display
 */
export function formatMasked(value, _row, _property, options) {
	if (value === null || value === undefined || value === '') {
		return ''
	}
	const text = String(value)
	const visible = Number.isInteger(options && options.visible) && options.visible >= 0 ? options.visible : 4
	if (text.length <= visible) {
		return text
	}
	return '*'.repeat(Math.min(text.length - visible, 5)) + (visible > 0 ? text.slice(-visible) : '')
}

/**
 * A stored value through a display map (`valueMap` registry key): the label
 * `options.map` gives the value, else the value as stored. "Besloten
 * Vennootschap" reads "BV" on DqOrganisaties.
 *
 * @param {unknown} value The stored value.
 * @param {object} [_row] The full row (unused).
 * @param {object} [_property] The schema property (unused).
 * @param {{map?: Object<string, string>}} [options] The column's `formatterOptions`.
 * @return {string} The label, or the value.
 * @spec openspec/changes/archive/2026-12-05-value-map-formatter/specs/index-page/spec.md#requirement-a-column-can-show-stored-values-through-a-display-map
 */
export function formatValueMap(value, _row, _property, options) {
	if (value === null || value === undefined || value === '') {
		return ''
	}
	const map = options && options.map && typeof options.map === 'object' ? options.map : {}
	const label = Object.hasOwn(map, String(value)) ? map[String(value)] : undefined
	return typeof label === 'string' && label !== '' ? label : String(value)
}

/**
 * Built-in formatter registry merged under any consumer-registered
 * `formatters` in `CnAppRoot`'s `cnFormatters` provide.
 */
/**
 * An ISO-8601 period of one unit in words (`isoDuration` registry key):
 * `P10Y` reads "10 years", `P6W` "6 weeks". A retention period or a term is
 * stored as such a period and was shown raw. Anything that is not a one-unit
 * period is returned as written, `''` for null or empty.
 *
 * @param {unknown} value The stored period.
 * @return {string} The period in words.
 */
export function formatIsoDuration(value) {
	if (value === null || value === undefined || value === '') {
		return ''
	}
	const period = parseDuration(String(value))
	if (period === null) {
		return String(value)
	}
	const words = {
		years: () => n('nextcloud-vue', '%n year', '%n years', period.amount),
		months: () => n('nextcloud-vue', '%n month', '%n months', period.amount),
		weeks: () => n('nextcloud-vue', '%n week', '%n weeks', period.amount),
		days: () => n('nextcloud-vue', '%n day', '%n days', period.amount),
		hours: () => n('nextcloud-vue', '%n hour', '%n hours', period.amount),
		minutes: () => n('nextcloud-vue', '%n minute', '%n minutes', period.amount),
	}
	return words[period.unit] ? words[period.unit]() : String(value)
}

/** The ISO designator of each date unit a term is written in. */
const UNIT_DESIGNATOR = { years: 'Y', months: 'M', weeks: 'W', days: 'D' }

/**
 * A one-unit ISO-8601 period, a day count that is whole weeks read as weeks
 * (a term of `P28D` is "4 weeks"); null when it is not a one-unit period.
 *
 * @param {unknown} value The stored period.
 * @return {{amount: number, unit: string}|null}
 */
function termPeriod(value) {
	if (value === null || value === undefined || value === '') {
		return null
	}
	const period = parseDuration(String(value))
	if (period === null || !UNIT_DESIGNATOR[period.unit]) {
		return null
	}
	if (period.unit === 'days' && period.amount > 0 && period.amount % 7 === 0) {
		return { amount: period.amount / 7, unit: 'weeks' }
	}
	return period
}

/**
 * A term in words, with the extension it may get (`format: 'duration'`):
 * `P28D` reads "4 weeks", and with an extension of `P14D` "4 weeks,
 * extendable by 2" (the unit is said once when both share it). A time of
 * hours or minutes reads in words too (`PT6M` is "6 minutes"). A value that
 * is not a one-unit period is returned as written, '' for null or empty.
 *
 * @spec openspec/changes/data-widget-duration-format/specs/data-widget/spec.md#requirement-a-term-reads-in-words-with-its-extension
 * @spec openspec/changes/duration-time-units/specs/data-widget/spec.md#requirement-a-duration-in-hours-or-minutes-reads-in-words
 * @param {unknown} value The stored term.
 * @param {unknown} [extension] The stored extension period, if any.
 * @return {string}
 */
export function formatTermDuration(value, extension = null) {
	const term = termPeriod(value)
	if (term === null) {
		return value === null || value === undefined ? '' : formatIsoDuration(value)
	}
	const words = formatIsoDuration(`P${term.amount}${UNIT_DESIGNATOR[term.unit]}`)
	const extra = termPeriod(extension)
	if (extra === null || extra.amount === 0) {
		return words
	}
	const extraWords = extra.unit === term.unit
		? String(extra.amount)
		: formatIsoDuration(`P${extra.amount}${UNIT_DESIGNATOR[extra.unit]}`)
	return t('nextcloud-vue', '{term}, extendable by {extension}', { term: words, extension: extraWords })
}

/**
 * A Nextcloud user id as its display name (`userName` registry key): the id
 * while the name is looked up, and for a user nobody answers for.
 *
 * @spec openspec/changes/user-name-formatter/specs/user-name-formatter/spec.md#requirement-a-user-id-can-read-as-its-display-name
 * @param {unknown} value The user id.
 * @return {string} The display name, the id, or ''.
 */
export function formatUserName(value) {
	if (value === null || value === undefined || value === '' || typeof value === 'object') {
		return ''
	}
	return userDisplayName(value) || String(value)
}

/**
 * A Dutch postcode as people read it: "2999AA" (as the registers store it)
 * becomes "2999 AA". Anything that is not a Dutch postcode comes back as it is.
 *
 * @param {*} value The postcode.
 * @return {string} The postcode with its space, the value as it is, or ''.
 * @spec openspec/changes/facts-postcode-format/specs/facts-postcode-format/spec.md#requirement-a-facts-part-can-write-a-dutch-postcode-with-its-space
 */
export function formatPostcode(value) {
	if (value === null || value === undefined || typeof value === 'object') {
		return ''
	}
	const text = String(value).trim()
	const match = /^([1-9]\d{3})\s*([a-zA-Z]{2})$/.exec(text)
	return match ? `${match[1]} ${match[2].toUpperCase()}` : text
}

export const BUILT_IN_FORMATTERS = {
	date: formatDate,
	datetime: formatDateTime,
	'relative-time': formatRelativeTime,
	daysSince: formatDaysSince,
	daysUntil: formatDaysUntil,
	relativeDate: formatRelativeDay,
	currency: formatCurrency,
	conditionalPhrase: formatConditionalPhrase,
	count: formatCount,
	connectionStatus: formatConnectionStatus,
	connectionSettingsLabel: formatConnectionSettingsLabel,
	masked: formatMasked,
	isoDuration: formatIsoDuration,
	termDuration: formatTermDuration,
	valueMap: formatValueMap,
	userName: formatUserName,
	postcode: formatPostcode,
}
