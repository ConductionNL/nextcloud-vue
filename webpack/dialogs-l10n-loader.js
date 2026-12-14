/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Webpack loader for @nextcloud/dialogs' toast chunk: the reader's language
 * of the package's own translations loads on its own, the others never.
 *
 * @nextcloud/dialogs 8 inlines every language's translations (all dialog
 * strings, the file picker's included) into `dist/chunks/toast-*.js`, the
 * chunk `showError` / `showSuccess` pull in, so every app that shows a toast
 * carries 37 languages in its eager bundle: ~280 KB of dossiq-main.js
 * (measured 7 Dec 2026). A reader needs one of them.
 *
 * The loader takes the array out of the chunk and puts each language in its
 * own chunk (a `data:` JSON module behind `import()`); the chunk then loads
 * the reader's language (the one the package's GettextBuilder detected) and
 * appends it to the same gettext instance. Strings asked before it lands (a
 * toast in the first frames of a page) answer in English, as the package
 * itself does for a language it has no translations for. English readers
 * load nothing.
 *
 * A chunk whose source does not have exactly the expected shape passes
 * through unchanged, so another @nextcloud/dialogs release builds as before.
 *
 * `withLeanBundles` applies it through `DIALOGS_L10N_RULE`.
 */

const vm = require('vm')

const HEAD = 'var gtBuilder = getGettextBuilder().detectLanguage();\nfor (const data of ['
const LOOP = ']) {\n\tconst { language, translations } = data;'
const BUILD = 'var gt = gtBuilder.build();'

/**
 * Whether a value is the package's translation list: `[{ language, translations: [{ msgid, msgstr: [] }] }]`.
 *
 * @param {unknown} list The evaluated array.
 * @return {boolean} True for that shape.
 */
function isTranslationList(list) {
	return Array.isArray(list) && list.every((entry) => entry !== null
		&& typeof entry === 'object'
		&& typeof entry.language === 'string'
		&& /^[\w@-]+$/.test(entry.language)
		&& Array.isArray(entry.translations)
		&& entry.translations.every((item) => item !== null
			&& typeof item === 'object'
			&& typeof item.msgid === 'string'
			&& Array.isArray(item.msgstr)))
}

/**
 * The bundle `GettextWrapper.addTranslations()` takes, as the package builds it.
 *
 * @param {Array<object>} translations One language's entries.
 * @return {object} `{ translations: { '': { [msgid]: entry } } }`.
 */
function gettextBundle(translations) {
	return { headers: {}, translations: { '': Object.fromEntries(translations.map((item) => [item.msgid, item])) } }
}

/**
 * The toast chunk with its translations split per language.
 *
 * @param {string} source The module source.
 * @return {string} The rewritten source, or the source itself when its shape differs.
 */
function splitDialogsL10n(source) {
	const head = source.indexOf(HEAD)
	const loop = source.indexOf(LOOP)
	const build = source.indexOf(BUILD)
	if (head < 0 || loop < head || build < loop
		|| source.indexOf(HEAD, head + 1) >= 0 || source.indexOf(BUILD, build + 1) >= 0) {
		return source
	}

	const arrayStart = head + HEAD.length - 1
	let list
	try {
		// The array is a plain literal in a package the app already bundles.
		list = vm.runInNewContext('(' + source.slice(arrayStart, loop + 1) + ')', Object.create(null), { timeout: 1000 })
	} catch {
		return source
	}
	if (!isTranslationList(list)) {
		return source
	}

	const loaders = list.map(({ language, translations }) => {
		const json = encodeURIComponent(JSON.stringify(gettextBundle(translations)))
		return `\t${JSON.stringify(language)}: () => import(/* webpackChunkName: "nextcloud-dialogs-l10n-${language}" */ "data:application/json,${json}")`
	})
	const lazy = `
var __cnDialogsL10n = {
${loaders.join(',\n')}
};
if (Object.prototype.hasOwnProperty.call(__cnDialogsL10n, gtBuilder.language)) {
	__cnDialogsL10n[gtBuilder.language]().then((module) => gt.addTranslations(module.default || module), () => {});
}`

	return source.slice(0, arrayStart) + '[' + source.slice(loop, build + BUILD.length) + lazy + source.slice(build + BUILD.length)
}

/**
 * The webpack loader entry.
 *
 * @param {string} source The module source.
 * @return {string} The rewritten source.
 */
module.exports = function dialogsL10nLoader(source) {
	return splitDialogsL10n(source)
}

module.exports.splitDialogsL10n = splitDialogsL10n
