/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * leanL10n: `@nextcloud/l10n` with DOMPurify run only when a translation
 * holds markup.
 *
 * `translate()` passes every answer through `DOMPurify.sanitize`, and
 * DOMPurify re-reads its whole configuration on each call before it notices
 * that a string without `<` has nothing to clean and returns it unchanged. A
 * dossiq list page asked for a few thousand labels per load and spent ~80 ms
 * in that configuration step. These functions ask for the answer unsanitized
 * and ask again, sanitized, only when it contains `<`, so every answer is the
 * one `@nextcloud/l10n` gives.
 *
 * The library build (rollup) points the library's own `@nextcloud/l10n`
 * imports at this module; everything else is re-exported unchanged.
 *
 * @module utils/leanL10n
 */

import { translate as l10nTranslate, translatePlural as l10nTranslatePlural } from '@nextcloud/l10n'

export * from '@nextcloud/l10n'

/**
 * The options object of a call, wherever `@nextcloud/l10n` would read it.
 *
 * @param {unknown} optionsOrNumber The fourth argument.
 * @param {unknown} options The fifth argument.
 * @return {object|undefined} The options, or undefined when none were given.
 */
function optionsOf(optionsOrNumber, options) {
	if (options && typeof options === 'object') {
		return options
	}
	return optionsOrNumber && typeof optionsOrNumber === 'object' ? optionsOrNumber : undefined
}

/**
 * Whether an unsanitized answer is what DOMPurify would return for it.
 *
 * @param {unknown} answer The unsanitized answer.
 * @return {boolean} True for a non-empty string without `<`.
 */
function needsNoSanitizing(answer) {
	return typeof answer === 'string' && answer !== '' && answer.indexOf('<') === -1
}

/**
 * Whether `translate` reads its options as the fourth argument (`@nextcloud/l10n` 4)
 * rather than the fifth, after a count (2 and 3).
 */
const TAKES_OPTIONS_FOURTH = l10nTranslate.length <= 4

/**
 * `translate` for `@nextcloud/l10n` 4: placeholders or a count, then the options.
 *
 * @param {string} app The app id.
 * @param {string} text The text.
 * @param {object|number} [placeholdersOrNumber] Placeholder values, or the count.
 * @param {object} [options] The options (`escape`, `sanitize`, `bundle`).
 * @return {string} The translated text.
 */
function translateOptionsFourth(app, text, placeholdersOrNumber, options) {
	if (options && typeof options === 'object' && options.sanitize === false) {
		return l10nTranslate(app, text, placeholdersOrNumber, options)
	}
	const unsanitized = { ...(options && typeof options === 'object' ? options : {}), sanitize: false }
	const answer = l10nTranslate(app, text, placeholdersOrNumber, unsanitized)
	return needsNoSanitizing(answer) ? answer : l10nTranslate(app, text, placeholdersOrNumber, options)
}

/**
 * `@nextcloud/l10n`'s `translate`, same arguments and same answer.
 *
 * @param {string} app The app id.
 * @param {string} text The text.
 * @param {object|number} [placeholdersOrNumber] Placeholder values, or the count.
 * @param {object|number} [optionsOrNumber] The count, or the options.
 * @param {object} [options] The options (`escape`, `sanitize`, `bundle`).
 * @return {string} The translated text.
 */
export function translate(app, text, placeholdersOrNumber, optionsOrNumber, options) {
	if (TAKES_OPTIONS_FOURTH) {
		return translateOptionsFourth(app, text, placeholdersOrNumber, optionsOrNumber)
	}
	const given = optionsOf(optionsOrNumber, options)
	if (given && given.sanitize === false) {
		return l10nTranslate(app, text, placeholdersOrNumber, optionsOrNumber, options)
	}
	const count = typeof optionsOrNumber === 'number' ? optionsOrNumber : undefined
	const unsanitized = { ...(given || {}), sanitize: false }
	// l10n reads `bundle` from the fifth argument only.
	if (given && given !== options) {
		delete unsanitized.bundle
	}
	const answer = l10nTranslate(app, text, placeholdersOrNumber, count, unsanitized)
	return needsNoSanitizing(answer) ? answer : l10nTranslate(app, text, placeholdersOrNumber, optionsOrNumber, options)
}

/**
 * `@nextcloud/l10n`'s `translatePlural`, same arguments and same answer.
 *
 * @param {string} app The app id.
 * @param {string} textSingular The singular text.
 * @param {string} textPlural The plural text.
 * @param {number} number The count.
 * @param {object} [vars] Placeholder values.
 * @param {object} [options] The options (`escape`, `sanitize`, `bundle`).
 * @return {string} The translated text.
 */
export function translatePlural(app, textSingular, textPlural, number, vars, options) {
	if (options && typeof options === 'object' && options.sanitize === false) {
		return l10nTranslatePlural(app, textSingular, textPlural, number, vars, options)
	}
	const answer = l10nTranslatePlural(app, textSingular, textPlural, number, vars, { ...(options && typeof options === 'object' ? options : {}), sanitize: false })
	return needsNoSanitizing(answer) ? answer : l10nTranslatePlural(app, textSingular, textPlural, number, vars, options)
}

export { translatePlural as n, translate as t }
