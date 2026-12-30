/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * intlCache: one Intl formatter per constructor, locale and options, reused.
 *
 * Building an `Intl.DateTimeFormat` costs ~80 µs in Chromium, formatting
 * with a built one under 1 µs; a list page built one per date cell and per
 * saved-view summary (dossiq Cases: 42 per load, Tasks: 33). Formatters are
 * immutable, so sharing one changes no output. A constructor that throws (an
 * unknown locale) throws as before and nothing is kept.
 *
 * @module utils/intlCache
 * @spec openspec/changes/archive/2026-12-05-intl-formatters-reused/specs/data-display/spec.md#requirement-a-date-number-or-list-formatter-is-built-once-per-locale-and-options
 */

const MAX_ENTRIES = 100
const cache = new Map()

/**
 * The cached formatter for a constructor, locale and options.
 *
 * @param {string} kind The cache key prefix (the constructor's name).
 * @param {Function} Ctor The Intl constructor.
 * @param {string|Array<string>|undefined} locale The locale(s), as the constructor takes them.
 * @param {object} [options] The constructor options.
 * @return {object} The formatter.
 */
function cached(kind, Ctor, locale, options) {
	const key = `${kind}|${Array.isArray(locale) ? locale.join(',') : String(locale)}|${options === undefined ? '' : JSON.stringify(options)}`
	let formatter = cache.get(key)
	if (formatter === undefined) {
		formatter = new Ctor(locale, options)
		if (cache.size >= MAX_ENTRIES) {
			cache.delete(cache.keys().next().value)
		}
		cache.set(key, formatter)
	}
	return formatter
}

/**
 * A shared `Intl.DateTimeFormat`.
 *
 * @param {string|Array<string>|undefined} locale The locale(s).
 * @param {object} [options] The options.
 * @return {Intl.DateTimeFormat} The formatter.
 */
export function dateTimeFormat(locale, options) {
	return cached('dtf', Intl.DateTimeFormat, locale, options)
}

/**
 * A shared `Intl.RelativeTimeFormat`.
 *
 * @param {string|Array<string>|undefined} locale The locale(s).
 * @param {object} [options] The options.
 * @return {Intl.RelativeTimeFormat} The formatter.
 */
export function relativeTimeFormat(locale, options) {
	return cached('rtf', Intl.RelativeTimeFormat, locale, options)
}

/**
 * A shared `Intl.ListFormat`.
 *
 * @param {string|Array<string>|undefined} locale The locale(s).
 * @param {object} [options] The options.
 * @return {Intl.ListFormat} The formatter.
 */
export function listFormat(locale, options) {
	return cached('lf', Intl.ListFormat, locale, options)
}

/**
 * Forget every kept formatter (tests).
 *
 * @return {void}
 */
export function clearIntlCache() {
	cache.clear()
}
