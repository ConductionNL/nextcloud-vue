/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The label lookup of an app whose manifest carries translations.
 *
 * Labels are written once, in the manifest's `i18n.sourceLanguage`, and
 * `i18n.labels[<language>]` maps the text as written to its translation. The
 * lookup, per label:
 *
 *  1. when the language is not the source language: the manifest's translation
 *     for the language, then for its base (`en_GB` falls back to `en`);
 *  2. otherwise the host's `translate(text, vars)`, whose answer is the text
 *     itself when it has no translation;
 *  3. the library's own catalog (`library`), for the strings a library
 *     component asks through `cnTranslate` and the app never translates. A
 *     host answer that reads the same as the text is a translation when
 *     `hasTranslation(text)` says the host's catalog holds the text (pipelinq
 *     nl "Open" -> "Open"), and then the library is not asked;
 *  4. the text as written.
 *
 * The fallback is per label, never per page. The manifest is read through a
 * getter on every call, so an edit to the working copy shows at once.
 *
 * @module utils/manifestTranslate
 * @spec openspec/changes/manifest-i18n-labels/tasks.md#task-2
 */

/**
 * The base of a language code: `en_GB` and `en-GB` give `en`.
 *
 * @param {string} language A Nextcloud language code.
 * @return {string} The part before the region.
 */
export function baseLanguage(language) {
	return String(language || '').split(/[-_]/)[0]
}

/**
 * Fill `{name}` placeholders from `vars`, as Nextcloud's `t()` does.
 *
 * @param {string} text The text.
 * @param {object} [vars] Values by placeholder name.
 * @return {string} The text with the placeholders filled.
 */
function fill(text, vars) {
	if (!vars || typeof vars !== 'object') {
		return text
	}
	return text.replace(/\{(\w+)\}/g, (match, name) => (Object.hasOwn(vars, name) ? String(vars[name]) : match))
}

/** Most answers one memo keeps before it starts over (a manifest editor can mint many labels). */
const MEMO_LIMIT = 5000

/**
 * The loaded Nextcloud catalogs, one object per app, or an empty list.
 *
 * @return {object[]} The registry's catalog objects.
 */
function loadedCatalogs() {
	const registry = typeof globalThis !== 'undefined' ? globalThis._oc_l10n_registry_translations : null
	return registry && typeof registry === 'object' ? Object.values(registry) : []
}

/**
 * Remember a translate function's answers for texts without placeholders,
 * per language. `@nextcloud/l10n`'s `translate()` runs DOMPurify over every
 * answer, and the root asks the host and then the library for every label on
 * every render, so a list page spent ~170 ms of its boot in DOMPurify. The
 * memo starts over when a catalog is registered or replaced (the registry
 * keeps one object per app and swaps it on registration) or when the
 * language changes; calls with `vars` always go through.
 *
 * @param {(text: string, vars?: object) => string} fn The translate function.
 * @param {() => string} getLanguage The language to show.
 * @return {(text: string, vars?: object) => string} The same lookup, remembered.
 * @spec openspec/changes/manifest-i18n-labels/tasks.md#task-2
 */
export function memoTranslate(fn, getLanguage) {
	const answers = new Map()
	let catalogs = []
	let language = null
	const fresh = () => {
		const now = loadedCatalogs()
		const lang = String(getLanguage() || '')
		if (lang !== language || now.length !== catalogs.length || now.some((catalog, i) => catalog !== catalogs[i]) || answers.size >= MEMO_LIMIT) {
			answers.clear()
			catalogs = now
			language = lang
		}
	}
	return (text, vars) => {
		if (vars !== undefined || typeof text !== 'string') {
			return fn(text, vars)
		}
		fresh()
		if (!answers.has(text)) {
			answers.set(text, fn(text, vars))
		}
		return answers.get(text)
	}
}

/**
 * Build the lookup the root provides as `cnTranslate`.
 *
 * @param {object} options Options.
 * @param {() => (object|null|undefined)} options.getManifest The live manifest (the editor's working copy while editing).
 * @param {() => string} options.getLanguage The language to show.
 * @param {(text: string, vars?: object) => string} [options.translate] The host's translate.
 * @param {(text: string, vars?: object) => string} [options.library] The library's translate, asked when the host has no translation.
 * @param {(text: string) => boolean} [options.hasTranslation] Whether the host's catalog holds the text, so an answer equal to it is a translation.
 * @return {Function} `(text, vars) => string`, with `lookup`, `fellBack` and `sourceLanguage` attached.
 * @spec openspec/changes/translate-identical-label/specs/manifest-i18n/spec.md
 */
export function createManifestTranslate({ getManifest, getLanguage, translate, library, hasTranslation }) {
	const host = memoTranslate(typeof translate === 'function' ? translate : (text) => text, getLanguage)
	library = typeof library === 'function' ? memoTranslate(library, getLanguage) : library

	const i18n = () => {
		const block = getManifest() && getManifest().i18n
		return block && typeof block === 'object' ? block : null
	}

	const lookup = (text, vars) => {
		if (typeof text !== 'string' || text === '') {
			return { text, fellBack: false }
		}
		const block = i18n()
		const language = String(getLanguage() || '')
		const source = block ? block.sourceLanguage : null
		const inSource = !block || language === source || baseLanguage(language) === baseLanguage(source)
		if (block && !inSource && block.labels) {
			for (const candidate of [language, baseLanguage(language)]) {
				const table = block.labels[candidate]
				if (table && typeof table[text] === 'string' && table[text] !== '') {
					return { text: fill(table[text], vars), fellBack: false }
				}
			}
		}
		const answer = host(text, vars)
		let shown = typeof answer === 'string' && answer !== '' ? answer : fill(text, vars)
		const hostKnows = typeof hasTranslation === 'function' && hasTranslation(text) === true
		if (hostKnows) {
			return { text: shown, fellBack: false }
		}
		if (shown === fill(text, vars) && typeof library === 'function') {
			const own = library(text, vars)
			if (typeof own === 'string' && own !== '') {
				shown = own
			}
		}
		return { text: shown, fellBack: !!block && !inSource && shown === fill(text, vars) }
	}

	const translateLabel = (text, vars) => lookup(text, vars).text
	translateLabel.lookup = lookup
	translateLabel.fellBack = (text, vars) => lookup(text, vars).fellBack
	Object.defineProperty(translateLabel, 'sourceLanguage', { get: () => (i18n() ? i18n().sourceLanguage : '') })
	return translateLabel
}

/**
 * The `lang` attribute for a label: the manifest's source language when the
 * label fell back to its written text in another language, else null.
 *
 * @param {Function|null} translate The injected `cnTranslate`.
 * @param {string} text The label as written.
 * @return {string|null} The language code, or null.
 */
export function labelLang(translate, text) {
	if (translate && typeof translate.fellBack === 'function' && translate.fellBack(text)) {
		return translate.sourceLanguage || null
	}
	return null
}

/**
 * Whether an app's loaded Nextcloud catalog holds a text, so the app's
 * answer for it is a translation even when it reads the same as the text.
 * Nextcloud keeps every loaded app catalog on
 * `window._oc_l10n_registry_translations` (`@nextcloud/l10n`).
 *
 * @param {string} appId The app id.
 * @param {string} text The text as written.
 * @return {boolean} True when the app's catalog has the text.
 * @spec openspec/changes/translate-identical-label/specs/manifest-i18n/spec.md
 */
export function appCatalogHas(appId, text) {
	const registry = typeof window !== 'undefined' ? window._oc_l10n_registry_translations : null
	const bundle = registry && appId ? registry[appId] : null
	return Boolean(bundle) && typeof text === 'string' && Object.hasOwn(bundle, text)
}
