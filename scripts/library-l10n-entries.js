/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The library's strings for one language, ready for an app's build to merge
 * into its own browser catalogue (`l10n/<lang>.js`). Nextcloud then loads them
 * with the app's strings for the reader's language only, and
 * `registerTranslations({ appId })` registers them for the library without
 * reading a bundled catalogue.
 *
 * An app's `scripts/build-l10n-js.js` merges the result under its own keys
 * (the app's value wins on a shared key) and writes it to the `.js` file only,
 * never to the PHP `l10n/<lang>.json` slice:
 *
 *     const { libraryEntries } = require('@conduction/nextcloud-vue/scripts/library-l10n-entries.js')
 *     const merged = { ...libraryEntries(lang), ...appTranslations }
 */

const fs = require('fs')
const path = require('path')

/** The key that tells registerTranslations() the catalogue carries the library's strings. */
const LIBRARY_MARKER = '__nextcloud-vue-l10n__'

const L10N_DIR = path.join(__dirname, '..', 'l10n')

/**
 * Read one of the library's catalogues.
 *
 * @param {string} lang The language code.
 * @return {object|null} The catalogue, or null when the library has none.
 */
function readCatalogue(lang) {
	const file = path.join(L10N_DIR, `${lang}.json`)
	if (!fs.existsSync(file)) {
		return null
	}
	return JSON.parse(fs.readFileSync(file, 'utf8'))
}

/**
 * The library's entries for one language: its translations, its plurals under
 * the `_<singular>_::_<plural>_` key @nextcloud/l10n looks them up by (the
 * same rule as pluralEntries() in src/l10n/index.js), and the marker. For
 * English the entries equal to their key are left out, since t() falls back
 * to the key anyway. A language the library has no catalogue for gets only
 * the marker, so the library still reads the app's catalogue and falls back
 * to English per string.
 *
 * @param {string} lang The language code, such as `nl` or `de_DE`.
 * @return {object} The entries to merge.
 */
function libraryEntries(lang) {
	const base = String(lang || 'en').split(/[-_]/)[0]
	const english = readCatalogue('en') ?? { translations: {}, plurals: {} }
	const bundle = readCatalogue(base) ?? { translations: {}, plurals: {} }
	const entries = {}
	for (const [key, value] of Object.entries(bundle.translations ?? {})) {
		if (typeof value !== 'string' || value === '' || (base === 'en' && value === key)) {
			continue
		}
		entries[key] = value
	}
	for (const [singular, forms] of Object.entries(bundle.plurals ?? {})) {
		const englishPlural = english.plurals?.[singular]?.[1]
		if (!englishPlural || !Array.isArray(forms)) {
			continue
		}
		entries[`_${singular}_::_${englishPlural}_`] = forms
	}
	entries[LIBRARY_MARKER] = '1'
	return entries
}

module.exports = { LIBRARY_MARKER, libraryEntries }
