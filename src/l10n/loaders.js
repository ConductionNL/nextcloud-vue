/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The library's catalogues, one lazy chunk per language. English is not here:
 * its keys are the strings, and src/l10n/index.js imports its slim catalogue
 * statically for the plural msgids. Jest maps this module to
 * tests/__mocks__/l10nLoadersSync.js, which hands every catalogue over at once
 * so the tests that expect Dutch right after registerTranslations() stay sync.
 */

// One entry per locale the Conduction fleet targets (the keepiq locale set).
// Only nl is anywhere near complete; a key a sparse catalogue lacks falls back
// to the English source string at t() time.
const LOADERS = {
	be: () => import('../../l10n/be.json'),
	bg: () => import('../../l10n/bg.json'),
	bs: () => import('../../l10n/bs.json'),
	ca: () => import('../../l10n/ca.json'),
	cs: () => import('../../l10n/cs.json'),
	da: () => import('../../l10n/da.json'),
	de: () => import('../../l10n/de.json'),
	el: () => import('../../l10n/el.json'),
	es: () => import('../../l10n/es.json'),
	et: () => import('../../l10n/et.json'),
	fi: () => import('../../l10n/fi.json'),
	fr: () => import('../../l10n/fr.json'),
	ga: () => import('../../l10n/ga.json'),
	hr: () => import('../../l10n/hr.json'),
	hu: () => import('../../l10n/hu.json'),
	is: () => import('../../l10n/is.json'),
	it: () => import('../../l10n/it.json'),
	lb: () => import('../../l10n/lb.json'),
	lt: () => import('../../l10n/lt.json'),
	lv: () => import('../../l10n/lv.json'),
	mk: () => import('../../l10n/mk.json'),
	mt: () => import('../../l10n/mt.json'),
	nb: () => import('../../l10n/nb.json'),
	nl: () => import('../../l10n/nl.json'),
	pl: () => import('../../l10n/pl.json'),
	pt: () => import('../../l10n/pt.json'),
	rm: () => import('../../l10n/rm.json'),
	ro: () => import('../../l10n/ro.json'),
	ru: () => import('../../l10n/ru.json'),
	sk: () => import('../../l10n/sk.json'),
	sl: () => import('../../l10n/sl.json'),
	sq: () => import('../../l10n/sq.json'),
	sr: () => import('../../l10n/sr.json'),
	sv: () => import('../../l10n/sv.json'),
	tr: () => import('../../l10n/tr.json'),
	uk: () => import('../../l10n/uk.json'),
}

const loaded = {}

/**
 * The catalogue of a language this page already fetched.
 *
 * @param {string} lang A language code such as `nl`.
 * @return {object|null} The catalogue, or null when not fetched (yet).
 */
export function loadedCatalogue(lang) {
	return loaded[lang] ?? null
}

/**
 * Fetch a language's catalogue once.
 *
 * @param {string} lang A language code such as `nl`.
 * @return {Promise<object|null>} The catalogue, or null for a language the library has none for.
 */
export async function loadCatalogue(lang) {
	if (loaded[lang]) {
		return loaded[lang]
	}
	const loader = LOADERS[lang]
	if (!loader) {
		return null
	}
	const module = await loader()
	loaded[lang] = module.default ?? module
	return loaded[lang]
}
