// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2

import { translate as t } from '@nextcloud/l10n'
import { ageInDays, boardDateLocale, formatAgo, formatBoardDate, formatBoardWeekday, formatRelativeDate, formatSoon, formatTimeOfDay, isoWeek } from './boardDate.js'
import { BUILT_IN_FORMATTERS } from './builtInFormatters.js'
import { parseDateValue } from './dateVariant.js'
import { formatMoney, metricLocale } from './formatMetric.js'
import { groupDisplayName, loadGroupDisplayName } from './groupAutocomplete.js'
import { readPath } from './readPath.js'
import { userDisplayName } from './userDisplayName.js'
import { userLocale } from './userLocale.js'

const TOKEN = /\{([^{}\s|]+)(?:\|([A-Za-z]+)(?::([^{}\s]+))?)?\}/g

/**
 * A moment in the board's short form with the time: "4 okt, 10:52", or
 * "14 feb 2024, 09:00" outside the current year. A day without a time
 * ("2026-11-27") writes the day alone: it has no time to show.
 *
 * @param {unknown} value A Date, a timestamp or an ISO string.
 * @param {Date} [now] The reference moment.
 * @param {string} [separator] What stands between the day and the time; a note writes a space ("6 okt 11:10").
 * @return {string} The text, or '' when the value is not a date.
 * @spec openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-record-list-shows-the-objects-that-point-at-this-record
 */
export function formatBoardDateTime(value, now = new Date(), separator = ', ') {
	const day = formatBoardDate(value, now)
	const date = parseDateValue(value)
	if (day === '' || date === null) {
		return ''
	}
	if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
		return day
	}
	let time
	try {
		time = new Intl.DateTimeFormat(boardDateLocale(), { hour: '2-digit', minute: '2-digit' }).format(date)
	} catch {
		time = new Intl.DateTimeFormat(userLocale(), { hour: '2-digit', minute: '2-digit' }).format(date)
	}
	return `${day}${separator}${time}`
}

/**
 * A date with the month written out: "7 oktober", or "6 oktober 2026"
 * outside the current year or when `withYear` asks for it.
 *
 * @param {unknown} value A Date, a timestamp or an ISO string.
 * @param {Date} now The reference moment.
 * @param {boolean} [withYear] Always write the year.
 * @return {string} The text, or '' when the value is not a date.
 * @spec openspec/specs/detail-page-board-look/spec.md#requirement-the-header-meta-line-formats-users-long-dates-and-enum-labels
 */
export function formatLongDate(value, now = new Date(), withYear = false) {
	const date = parseDateValue(value)
	if (date === null) {
		return ''
	}
	const options = { day: 'numeric', month: 'long' }
	if (withYear || date.getFullYear() !== now.getFullYear()) {
		options.year = 'numeric'
	}
	try {
		return new Intl.DateTimeFormat(boardDateLocale(), options).format(date)
	} catch {
		return new Intl.DateTimeFormat(userLocale(), options).format(date)
	}
}

/**
 * A date written out in full, the way a letter or an invitation does:
 * "Donderdag 12 november 2026". The weekday is capitalised, because the
 * line starts with it.
 *
 * @param {unknown} value A Date, a timestamp or an ISO string.
 * @return {string} The text, or '' when the value is not a date.
 * @spec openspec/specs/detail-page-board-look/spec.md#requirement-a-template-can-write-a-date-in-full
 */
export function formatFullDate(value) {
	const date = parseDateValue(value)
	if (date === null) {
		return ''
	}
	const options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
	let text
	try {
		text = new Intl.DateTimeFormat(boardDateLocale(), options).format(date)
	} catch {
		text = new Intl.DateTimeFormat(userLocale(), options).format(date)
	}
	return text.charAt(0).toLocaleUpperCase() + text.slice(1)
}

/**
 * How many entries a list holds; with a key, the entries of that list in each
 * of its entries summed (`{sections|count:items}`: the questions of every
 * section of a checklist).
 *
 * @param {Array} list The list.
 * @param {string} key The key of each entry's own list, or '' to count the entries.
 * @return {number} The count.
 */
function countEntries(list, key) {
	if (key === '') {
		return list.length
	}
	return list.reduce((sum, entry) => sum + (entry && Array.isArray(entry[key]) ? entry[key].length : 0), 0)
}

/**
 * Whether a named formatter is the library's own `date` or `datetime`, which
 * CnAppRoot puts in every page's formatters: the template's board date
 * ("28 okt") wins over it, an app's own formatter of that name does not.
 *
 * @param {string} format The format name.
 * @param {(value: unknown, row?: object) => unknown} formatter The formatter found under that name.
 * @return {boolean} True for the built-in date formatters.
 * @spec openspec/specs/template-date-not-shadowed/spec.md
 */
function isBuiltInDateFormatter(format, formatter) {
	return (format === 'date' || format === 'datetime') && formatter === BUILT_IN_FORMATTERS[format]
}

/**
 * Format one token value.
 *
 * @param {unknown} value The raw value.
 * @param {string} format `date`, `datetime`, `weekday`, `longdate`, `fulldate`, `time`, `user`, `group`, `currency`, `relative`, `relativetime`, `ago`, `soon`, `week`, `days`, `lower`, `mailbox`, `values` or '' (as is).
 * @param {Date} now The reference moment.
 * @param {string} [arg] The format's argument (`currency:EUR`, or a row path holding the code).
 * @param {object|null} [object] The row, for a currency read from a field.
 * @param {object|null} [config] The app config map, for the reporting currency.
 * @param {object|null} [formatters] The app's named formatters (`cnFormatters`), for any other format name.
 * @return {string} The text, '' when nothing can be shown.
 * @spec openspec/specs/map-list-formatters/spec.md#requirement-a-map-list-reads-display-names-through-the-apps-formatters
 * @spec openspec/specs/record-list-table/spec.md#requirement-a-template-can-write-the-values-of-a-map
 */
function formatValue(value, format, now, arg = '', object = null, config = null, formatters = null) {
	// `{list|count}`: how many entries a list holds, nothing for an empty one.
	if (format === 'count') {
		const count = Array.isArray(value) ? countEntries(value, arg) : Number(value)
		return Number.isFinite(count) && count > 0 ? String(count) : ''
	}
	// `{map|values}`: the plain values of a map or list in one line;
	// `{list|values:name}` writes each through the app's formatter `name`
	// (a list of codes as their labels), leaving out what it cannot show.
	if (format === 'values' && value !== null && typeof value === 'object') {
		const through = arg !== '' && formatters && typeof formatters[arg] === 'function' ? formatters[arg] : null
		return Object.values(value)
			.filter((entry) => (typeof entry === 'string' && entry !== '') || (typeof entry === 'number' && Number.isFinite(entry)))
			.map((entry) => (through ? through(entry, object) : entry))
			.filter((entry) => entry !== null && entry !== undefined && String(entry) !== '')
			.join(' · ')
	}
	if (value === null || value === undefined || value === '' || typeof value === 'object') {
		return ''
	}
	if (format !== '' && formatters && typeof formatters[format] === 'function' && !isBuiltInDateFormatter(format, formatters[format])) {
		const shown = formatters[format](value, object)
		return shown === null || shown === undefined ? '' : String(shown)
	}
	if (format === 'date') {
		return formatBoardDate(value, now)
	}
	if (format === 'datetime') {
		return formatBoardDateTime(value, now)
	}
	if (format === 'weekday') {
		return formatBoardWeekday(value, now, { today: arg === 'today' })
	}
	if (format === 'week') {
		const date = parseDateValue(value)
		return date === null ? '' : t('nextcloud-vue', 'Week {week}', { week: isoWeek(date) })
	}
	if (format === 'longdate') {
		return formatLongDate(value, now, arg === 'year')
	}
	if (format === 'fulldate') {
		return formatFullDate(value)
	}
	if (format === 'user') {
		return userDisplayName(value)
	}
	if (format === 'group') {
		const name = groupDisplayName(value)
		if (name === null) {
			loadGroupDisplayName(value)
			return ''
		}
		return name
	}
	if (format === 'time') {
		const date = parseDateValue(value)
		return date === null ? '' : formatTimeOfDay(date)
	}
	if (format === 'currency') {
		// `{amount|currency:EUR}` names the code, `{amount|currency:price.code}`
		// reads it from the row, `{amount|currency}` is the app's reporting
		// currency (EUR without one).
		const isCode = /^[A-Za-z]{3}$/.test(arg)
		return formatMoney(value, { currency: isCode ? arg : undefined, currencyField: !isCode && arg ? arg : undefined }, object, config)
	}
	if (format === 'relative') {
		// `{path|relative:time-today}`: the time of day after "today" only
		// ("vandaag, 08.52", then "gisteren", "5 okt"), as a mail list says it.
		if (arg === 'time-today') {
			const date = parseDateValue(value)
			return formatRelativeDate(value, { now, withTime: date !== null && ageInDays(date, now) === 0 })
		}
		return formatRelativeDate(value, { now })
	}
	if (format === 'relativetime') {
		return formatRelativeDate(value, { now, withTime: true })
	}
	if (format === 'ago') {
		return formatAgo(value, now)
	}
	if (format === 'soon') {
		return formatSoon(value, now)
	}
	if (format === 'mailbox') {
		// An address up to and with its @ ("gemeente@" from gemeente@zuiddrecht.nl).
		const text = String(value)
		const at = text.indexOf('@')
		return at > 0 ? text.slice(0, at + 1) : text
	}
	if (format === 'lower') {
		return String(value).toLocaleLowerCase()
	}
	// `{name|lowerfirst}`: a name inside a sentence, "Verenigingen in Zuiddrecht"
	// read as "verenigingen in Zuiddrecht".
	if (format === 'lowerfirst') {
		const text = String(value)
		return text.charAt(0).toLocaleLowerCase() + text.slice(1)
	}
	// `{count|plural:bid:bids}`: the number and the noun that agrees with it,
	// "1 inschrijving" / "5 inschrijvingen". The nouns sit in the template, so
	// they are translated with it.
	if (format === 'plural') {
		const number = Number(value)
		const [one = '', other = one] = arg.split(':')
		if (!Number.isFinite(number) || one === '') {
			return ''
		}
		return `${number} ${number === 1 ? one : other}`
	}
	// `{count|words:nul:een:twee:drie}`: a small number written as a word, the
	// words listed by number from 0 in the (translated) template, so "Twee van
	// de drie beoordelaars" reads as the board writes it. A number past the
	// list, or one that is not a whole number from 0, is written as digits.
	if (format === 'words') {
		const number = Number(value)
		const words = arg.split(':')
		if (!Number.isInteger(number) || number < 0 || number >= words.length || words[number] === '') {
			return String(value)
		}
		return words[number]
	}
	// `{count|number}`: grouped in the user's locale, "2.180" in Dutch.
	if (format === 'number') {
		const number = Number(value)
		return Number.isFinite(number) ? new Intl.NumberFormat(metricLocale()).format(number) : String(value)
	}
	if (format === 'postcode') {
		// A Dutch postcode with its space ("3812ZX" reads "3812 ZX").
		return BUILT_IN_FORMATTERS.postcode(value)
	}
	if (format === 'days') {
		// Whole days from the date to now (0 for today; negative for a future date).
		const date = parseDateValue(value)
		return date === null ? '' : String(Math.floor((now.getTime() - date.getTime()) / 86400000))
	}
	return String(value)
}

/**
 * Fill a row template such as `"{identifier} · {caseTypeName}"` or
 * `"Termijn {deadline|date}"` from an object.
 *
 * Every `{path}` token is a dot path into the object; `{path|date}` and
 * `{path|datetime}` format it as the boards write dates, `{path|weekday}` adds
 * the short weekday ("wo 7 okt"; `{path|weekday:today}` reads "Vandaag, wo 7 okt"
 * for today), `{path|longdate}` writes the month out ("7 oktober";
 * `{path|longdate:year}` always adds the year), `{path|fulldate}` writes the weekday and the year too ("Donderdag 12 november 2026"), `{path|time}` is the time
 * of day ("08:45"), `{path|user}` is a user id's display name (looked up
 * once, '' until it arrives), `{path|group}` is a group id's display name
 * (the same, through the group name cache), `{path|currency}`,
 * `{path|currency:EUR}` and `{path|currency:field}` write an amount in a
 * currency (a code, or the row field that holds it; without either, or when
 * the row field is empty, the app's reporting currency), `{path|relative}` and
 * `{path|relativetime}` say "today", "yesterday" and then the short date
 * ("vandaag, 09.42"; `{path|relative:time-today}` adds the time for today only), `{path|ago}` says how long ago it was ("10 min
 * geleden", "vanochtend", "vrijdag"), `{path|soon}` says when a coming moment
 * is due ("13.00" today, "morgen", "woensdag", then the short date), `{path|postcode}` writes a Dutch postcode with its space ("3812 ZX"), and `{path|days}` is the
 * whole days since that date ("has waited {createdAt|days} days"),
 * `{path|count}` is how many entries a list holds (nothing for an empty one;
 * `{path|count:key}` sums the `key` list of each entry),
 * `{path|values}` writes the text and number values of a map or list,
 * joined by " · " (a variant's attributes: "Huishouden · grijze en blauwe containers"),
 * `{path|plural:one:other}` writes a number with the noun that agrees with it
 * ("{bids|plural:bid:bids}" reads "1 bid", "5 bids"),
 * `{path|words:zero:one:two:three}` writes a small number as the word at
 * its place in the list ("{n|words:nul:een:twee:drie}" reads "twee" for 2;
 * digits past the list),
 * `{path|lower}` writes the value in lower case ("Step 2: {statusLabel|lower}"
 * reads "Step 2: in progress" mid-sentence), and any other name is one of
 * the app's formatters, passed as `context.formatters` (`{id|caseAddress}`).
 * A token without a
 * value empties the WHOLE template, because "Termijn " is worse than nothing.
 * A template without tokens is returned as written (a constant label).
 *
 * @param {string} template The template, already translated.
 * @param {object|null} object The object to read.
 * @param {Date} [now] The reference moment for dates.
 * @param {{config?: object, formatters?: object}|null} [context] The app config map, for the reporting currency of a money token, and the app's named formatters.
 * @return {string} The filled text, or ''.
 * @spec openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-record-list-shows-the-objects-that-point-at-this-record
 */
export function fillTemplate(template, object, now = new Date(), context = null) {
	if (typeof template !== 'string' || template.trim() === '') {
		return ''
	}
	let missing = false
	const text = template.replace(TOKEN, (_match, path, format, arg) => {
		const value = object && typeof object === 'object' ? readPath(object, path) : undefined
		const shown = formatValue(value, format || '', now, arg || '', object, context && context.config ? context.config : null, context && context.formatters ? context.formatters : null)
		if (shown === '') {
			missing = true
		}
		return shown
	})
	return missing ? '' : text.trim()
}

/**
 * The first of several templates that fills: `["Klaar {closedAt|date}",
 * "Termijn {deadline|date}"]` reads "Klaar ..." once the case is closed and
 * "Termijn ..." while it is open. A single string is one candidate.
 *
 * @param {string|string[]} templates The candidates, in order.
 * @param {object|null} object The object to read.
 * @param {(key: string) => string} [translate] Applied to each template before filling.
 * @param {Date} [now] The reference moment for dates.
 * @param {{config?: object}|null} [context] Passed on to `fillTemplate`.
 * @return {string} The first filled text, or ''.
 * @spec openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-record-list-shows-the-objects-that-point-at-this-record
 */
export function firstFilled(templates, object, translate = (key) => key, now = new Date(), context = null) {
	const list = Array.isArray(templates) ? templates : [templates]
	for (const template of list) {
		if (typeof template !== 'string') {
			continue
		}
		const text = fillTemplate(translate(template), object, now, context)
		if (text !== '') {
			return text
		}
	}
	return ''
}

/**
 * Split a template into literal, field, literal, … as
 * `template.split(/\{([^}]+)\}/)` does, in one linear pass.
 *
 * @param {string} template The template, with `{field}` placeholders.
 * @return {string[]} The literals at even indexes, the field names at odd ones.
 */
function splitFields(template) {
	const parts = []
	let literalStart = 0
	let open = template.indexOf('{')
	while (open !== -1) {
		const close = template.indexOf('}', open + 1)
		if (close === -1) {
			break
		}
		if (close === open + 1) {
			open = template.indexOf('{', close + 1)
			continue
		}
		parts.push(template.slice(literalStart, open), template.slice(open + 1, close))
		literalStart = close + 1
		open = template.indexOf('{', literalStart)
	}
	parts.push(template.slice(literalStart))
	return parts
}

/**
 * Fill a template such as `"{identifier} · {requester}"` field by field
 * (a table column's `secondary` line, a detail page's meta line).
 *
 * A field without a value takes its separator with it: the text between two
 * fields belongs to the field after it, so an empty requester leaves
 * "2026-0002", not "2026-0002 ·", and an empty first field does not leave a
 * leading separator either. Text before the first field and after the last
 * one is kept as written. A template whose fields all have values fills
 * exactly as before.
 *
 * @spec openspec/specs/zuiddrecht-pixel-gaps-3/spec.md#requirement-an-empty-field-takes-its-separator-with-it
 * @param {string} template The template, with `{field}` placeholders.
 * @param {(key: string) => string} valueOf The text of a field ('' when empty).
 * @return {string} The filled template.
 */
export function joinTemplateParts(template, valueOf) {
	const parts = splitFields(template)
	if (parts.length === 1) {
		return parts[0]
	}
	const lead = parts[0]
	const tail = parts[parts.length - 1]
	let body = ''
	for (let i = 1; i < parts.length; i += 2) {
		const value = valueOf(parts[i].trim())
		if (value === '') {
			continue
		}
		// The literal before this field: the separator, unless nothing has
		// been written yet (then there is nothing to separate from).
		const separator = i === 1 ? '' : parts[i - 1]
		body += (body === '' ? '' : separator) + value
	}
	return lead + body + tail
}
