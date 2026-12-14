/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * widgetText — the value shape of a translatable widget text and the one
 * resolver every renderer uses.
 *
 * A translatable text is a plain string (the value of the dashboard's primary
 * language) or a language map `{ nl: 'Welkom', en: 'Welcome' }`. Which content
 * paths of a widget hold such a text is declared on its registry entry as
 * `translatable` (dot paths, `[]` for every item of an array); the chrome title
 * `customTitle` is translatable for every type that has chrome.
 *
 * @module utils/widgetText
 * @spec openspec/changes/translatable-widget-text-fields/specs/translatable-widget-text-fields/spec.md
 */

import { getLanguage } from '@nextcloud/l10n'
import { getWidgetTypeEntry } from '../components/CnWidgetGrid/dashboardWidgetRegistry.js'

/**
 * Provide/inject key a host uses to say which language a reader reads in:
 * `{ language, primary }` (or a ref or function returning it).
 *
 * @type {string}
 */
export const WIDGET_READER_LANGUAGE = 'cnWidgetReaderLanguage'

/**
 * Provide/inject key the widget window uses to tell its text fields which
 * language they edit: `{ active, primary, available }` (a computed ref).
 *
 * @type {string}
 */
export const WIDGET_TEXT_LANGUAGE = 'cnWidgetTextLanguage'

/**
 * The chrome title path, translatable on every type with chrome.
 *
 * @type {string}
 */
export const CHROME_TITLE_PATH = 'customTitle'

/**
 * The base language of a code: `nl_NL` and `nl-BE` become `nl`.
 *
 * @param {unknown} code A language code.
 * @return {string} The lower-case base code, or '' for anything else.
 */
export function baseLanguage(code) {
	if (typeof code !== 'string' || code.trim() === '') {
		return ''
	}
	return code.trim().split(/[-_]/)[0].toLowerCase()
}

/**
 * Whether a value is a language map (a plain object, not an array).
 *
 * @param {unknown} value The value.
 * @return {boolean}
 */
export function isLanguageMap(value) {
	return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/**
 * The keys of a singular/plural text (a stat caption's `{ singular, plural }`).
 *
 * @type {string[]}
 */
const PLURAL_FORM_KEYS = ['singular', 'plural']

/**
 * Whether a value is a singular/plural text `{ singular, plural }`, each form a
 * plain string or a language map, rather than a language map itself.
 *
 * @param {unknown} value The value.
 * @return {boolean}
 */
function isPluralForms(value) {
	if (!isLanguageMap(value)) {
		return false
	}
	const keys = Object.keys(value)
	return keys.length > 0 && keys.every((key) => PLURAL_FORM_KEYS.includes(key))
}

/**
 * The non-empty string entry of a map for a base language, keys normalised.
 *
 * @param {object} map The language map.
 * @param {string} language A base language code.
 * @return {string} The entry, or ''.
 */
function mapEntry(map, language) {
	if (language === '') {
		return ''
	}
	for (const [key, entry] of Object.entries(map)) {
		if (baseLanguage(key) === language && typeof entry === 'string' && entry !== '') {
			return entry
		}
	}
	return ''
}

/**
 * The text a reader sees: the reader's language entry, else the primary
 * entry, else the first non-empty entry, else ''. A plain string is returned
 * as it is.
 *
 * @param {unknown} value A plain string or a language map.
 * @param {string} [language] The reader's language.
 * @param {string} [primaryLanguage] The dashboard's primary language.
 * @return {string}
 */
export function resolveWidgetText(value, language, primaryLanguage) {
	if (typeof value === 'string') {
		return value
	}
	if (!isLanguageMap(value)) {
		return ''
	}
	const found = mapEntry(value, baseLanguage(language)) || mapEntry(value, baseLanguage(primaryLanguage))
	if (found !== '') {
		return found
	}
	const first = Object.values(value).find((entry) => typeof entry === 'string' && entry !== '')
	return first || ''
}

/**
 * A stored text as a form reads it: a plain string or a language map stays
 * as it is, anything else becomes the fallback.
 *
 * @param {unknown} value The stored value.
 * @param {string} [fallback] The value for anything else.
 * @return {string|object}
 */
export function asWidgetText(value, fallback = '') {
	return typeof value === 'string' || isLanguageMap(value) ? value : fallback
}

/**
 * A text trimmed in every language, '' when nothing is left.
 *
 * @param {unknown} value A plain string or a language map.
 * @return {string|object}
 */
export function trimWidgetText(value) {
	if (typeof value === 'string') {
		return value.trim()
	}
	if (!isLanguageMap(value)) {
		return ''
	}
	const map = {}
	for (const [key, entry] of Object.entries(value)) {
		if (typeof entry === 'string' && entry.trim() !== '') {
			map[key] = entry.trim()
		}
	}
	const keys = Object.keys(map)
	return keys.length === 0 ? '' : map
}

/**
 * Whether a text holds anything in any language, for a form's required check.
 *
 * @param {unknown} value A plain string or a language map.
 * @return {boolean}
 */
export function hasWidgetText(value) {
	return resolveWidgetText(value, '', '').trim() !== ''
}

/**
 * The value of one language only, without fallback. A plain string is the
 * primary language's value.
 *
 * @param {unknown} value A plain string or a language map.
 * @param {string} language The language asked for.
 * @param {string} primaryLanguage The primary language.
 * @return {string}
 */
export function widgetTextIn(value, language, primaryLanguage) {
	const lang = baseLanguage(language)
	const primary = baseLanguage(primaryLanguage)
	if (typeof value === 'string') {
		return lang === '' || lang === primary ? value : ''
	}
	if (!isLanguageMap(value)) {
		return ''
	}
	return mapEntry(value, lang || primary)
}

/**
 * The value with one language's text written. The primary language of a plain
 * string stays a plain string; writing a second language turns it into a map;
 * emptying the last other language turns it back into a plain string.
 *
 * @param {unknown} value The current value.
 * @param {string} language The language written.
 * @param {string} primaryLanguage The primary language.
 * @param {string} text The new text.
 * @return {string|object} The new value.
 */
export function setWidgetText(value, language, primaryLanguage, text) {
	const lang = baseLanguage(language)
	const primary = baseLanguage(primaryLanguage)
	if (!isLanguageMap(value) && (lang === '' || lang === primary)) {
		return text
	}
	const map = {}
	if (isLanguageMap(value)) {
		for (const [key, entry] of Object.entries(value)) {
			if (typeof entry === 'string' && entry !== '') {
				map[baseLanguage(key) || key] = entry
			}
		}
	} else if (typeof value === 'string' && value !== '' && primary !== '') {
		map[primary] = value
	}
	const target = lang || primary || Object.keys(map)[0] || ''
	if (target === '') {
		return text
	}
	if (text === '') {
		delete map[target]
	} else {
		map[target] = text
	}
	const keys = Object.keys(map)
	if (keys.length === 0) {
		return ''
	}
	if (primary !== '' && keys.length === 1 && keys[0] === primary) {
		return map[primary]
	}
	return map
}

/**
 * Split a path into segments: `links[].label` → `[{key: 'links', each: true}, {key: 'label', each: false}]`.
 *
 * @param {string} path A dot path.
 * @return {Array<{key: string, each: boolean}>}
 */
function pathSegments(path) {
	return String(path).split('.').filter((part) => part !== '').map((part) => (
		part.endsWith('[]') ? { key: part.slice(0, -2), each: true } : { key: part, each: false }
	))
}

/**
 * Every leaf value a path reaches in a content object.
 *
 * @param {unknown} node The content (or a part of it).
 * @param {Array<{key: string, each: boolean}>} segments The remaining segments.
 * @param {Array<unknown>} out The collected leaves.
 * @return {Array<unknown>}
 */
function collectLeaves(node, segments, out) {
	if (segments.length === 0) {
		out.push(node)
		return out
	}
	if (!isLanguageMap(node)) {
		return out
	}
	const [head, ...rest] = segments
	if (!Object.hasOwn(node, head.key)) {
		return out
	}
	const next = node[head.key]
	if (head.each) {
		if (Array.isArray(next)) {
			next.forEach((item) => collectLeaves(item, rest, out))
		}
		return out
	}
	return collectLeaves(next, rest, out)
}

/**
 * The node with the leaf at the path replaced by `fn(leaf)`, copied only along
 * the path and only where a leaf changed.
 *
 * @param {unknown} node The content (or a part of it).
 * @param {Array<{key: string, each: boolean}>} segments The remaining segments.
 * @param {(leaf: unknown) => unknown} fn The leaf transform.
 * @return {unknown}
 */
function mapLeaves(node, segments, fn) {
	if (segments.length === 0) {
		return fn(node)
	}
	if (!isLanguageMap(node)) {
		return node
	}
	const [head, ...rest] = segments
	if (!Object.hasOwn(node, head.key)) {
		return node
	}
	const current = node[head.key]
	let next
	if (head.each) {
		if (!Array.isArray(current)) {
			return node
		}
		let changed = false
		const items = current.map((item) => {
			const mapped = mapLeaves(item, rest, fn)
			changed = changed || mapped !== item
			return mapped
		})
		next = changed ? items : current
	} else {
		next = mapLeaves(current, rest, fn)
	}
	return next === current ? node : { ...node, [head.key]: next }
}

/**
 * Every leaf value the given paths reach.
 *
 * @param {object} content The widget content.
 * @param {string[]} paths The translatable paths.
 * @return {Array<unknown>}
 */
export function widgetTextLeaves(content, paths) {
	const out = []
	for (const path of paths || []) {
		collectLeaves(content, pathSegments(path), out)
	}
	return out
}

/**
 * A copy of the content with every leaf at the paths transformed. The content
 * itself is returned when nothing changed.
 *
 * @param {object} content The widget content.
 * @param {string[]} paths The paths.
 * @param {(leaf: unknown) => unknown} fn The leaf transform.
 * @return {object}
 */
export function mapWidgetTexts(content, paths, fn) {
	let result = content
	for (const path of paths || []) {
		result = mapLeaves(result, pathSegments(path), fn)
	}
	return result
}

const resolvedCache = new WeakMap()

/**
 * One text leaf resolved for the reader. A singular/plural text keeps its two
 * forms, each resolved, so the widget still picks the form by its count.
 *
 * @param {unknown} leaf The leaf.
 * @param {string} [language] The reader's language.
 * @param {string} [primaryLanguage] The primary language.
 * @return {unknown}
 */
function resolveWidgetLeaf(leaf, language, primaryLanguage) {
	if (isPluralForms(leaf)) {
		const forms = {}
		for (const [key, form] of Object.entries(leaf)) {
			forms[key] = isLanguageMap(form) ? resolveWidgetText(form, language, primaryLanguage) : form
		}
		return forms
	}
	return isLanguageMap(leaf) ? resolveWidgetText(leaf, language, primaryLanguage) : leaf
}

/**
 * A copy of the content with every declared path resolved to a plain string
 * for the reader. Content without a language map is returned as it is, and the
 * same content, paths and languages give the same object back.
 *
 * @param {object} content The widget content.
 * @param {string[]} paths The translatable paths.
 * @param {string} [language] The reader's language.
 * @param {string} [primaryLanguage] The primary language.
 * @return {object}
 */
export function resolveWidgetContent(content, paths, language, primaryLanguage) {
	if (!isLanguageMap(content) || !Array.isArray(paths) || paths.length === 0) {
		return content
	}
	const key = `${paths.join('|')}#${baseLanguage(language)}#${baseLanguage(primaryLanguage)}`
	const cached = resolvedCache.get(content)
	if (cached && cached.key === key) {
		return cached.value
	}
	const value = mapWidgetTexts(content, paths, (leaf) => resolveWidgetLeaf(leaf, language, primaryLanguage))
	resolvedCache.set(content, { key, value })
	return value
}

/**
 * The translatable paths of a widget type: its declared `translatable` paths
 * plus `customTitle` for a type that has chrome.
 *
 * @param {string} type The widget type.
 * @return {string[]}
 */
export function getTranslatablePaths(type) {
	const entry = getWidgetTypeEntry(type)
	const declared = entry && Array.isArray(entry.translatable) ? entry.translatable.filter((path) => typeof path === 'string' && path !== '') : []
	if (entry && entry.noChrome === true) {
		return declared
	}
	return declared.includes(CHROME_TITLE_PATH) ? declared : [...declared, CHROME_TITLE_PATH]
}

/**
 * The content paths of a type, without the chrome title.
 *
 * @param {string} type The widget type.
 * @return {string[]}
 */
export function getTranslatableContentPaths(type) {
	return getTranslatablePaths(type).filter((path) => path !== CHROME_TITLE_PATH)
}

/**
 * How many of a widget's texts are filled in a language, out of the texts
 * that hold a value in any language.
 *
 * @param {Array<unknown>} leaves The widget's text values.
 * @param {string} language The language counted.
 * @param {string} primaryLanguage The primary language.
 * @return {{filled: number, total: number}}
 */
export function countWidgetTexts(leaves, language, primaryLanguage) {
	let filled = 0
	let total = 0
	for (const leaf of leaves) {
		if (resolveWidgetText(leaf, primaryLanguage, primaryLanguage) === '') {
			continue
		}
		total++
		if (widgetTextIn(leaf, language, primaryLanguage) !== '') {
			filled++
		}
	}
	return { filled, total }
}

/**
 * Read a host's reader-language provide: an object, a ref or a function
 * returning `{ language, primary }`. The language defaults to the Nextcloud
 * language of the session.
 *
 * @param {unknown} provided The injected value.
 * @return {{language: string, primary: string}}
 */
export function readWidgetReaderLanguage(provided) {
	let value = provided
	if (typeof value === 'function') {
		value = value()
	}
	if (value && typeof value === 'object' && 'value' in value && !('language' in value)) {
		value = value.value
	}
	const language = (value && typeof value.language === 'string' && value.language) || getLanguage()
	const primary = (value && typeof value.primary === 'string' && value.primary) || ''
	return { language, primary }
}

/**
 * The name of a language in the session's language ("Dutch", "Nederlands").
 *
 * @param {string} code A language code.
 * @return {string}
 */
export function widgetLanguageName(code) {
	const base = baseLanguage(code)
	if (base === '') {
		return ''
	}
	try {
		const name = new Intl.DisplayNames([getLanguage() || 'en'], { type: 'language' }).of(base)
		return name ? name.charAt(0).toUpperCase() + name.slice(1) : base
	} catch {
		return base
	}
}
