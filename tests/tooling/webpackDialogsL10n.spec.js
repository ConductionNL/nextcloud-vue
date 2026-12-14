/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @jest-environment node
 *
 * Proof for `webpack/dialogs-l10n-loader.js`: @nextcloud/dialogs' toast chunk
 * keeps its code, loses its inlined 37-language array, and loads the reader's
 * language as its own `data:` JSON chunk with the same entries.
 */

const fs = require('fs')
const path = require('path')
const vm = require('vm')
const loader = require('../../webpack/dialogs-l10n-loader.js')

const { splitDialogsL10n } = loader

// A chunk in the shape @nextcloud/dialogs 8 emits, two languages.
function chunk(list = [
	{ language: 'nl', translations: [{ msgid: 'Undo', msgstr: ['Ongedaan maken'] }, { msgid: 'Choose %n file', msgid_plural: 'Choose %n files', msgstr: ['Kies %n bestand', 'Kies %n bestanden'] }] },
	{ language: 'pt_BR', translations: [{ msgid: 'Undo', msgstr: ['Desfazer\n\xA0'] }] },
]) {
	return [
		'import { getGettextBuilder } from "@nextcloud/l10n/gettext";',
		'//#region lib/utils/l10n.ts',
		'var gtBuilder = getGettextBuilder().detectLanguage();',
		'for (const data of ' + JSON.stringify(list, null, '\t') + ') {',
		'\tconst { language, translations } = data;',
		'\tconst bundle = {',
		'\t\theaders: {},',
		'\t\ttranslations: { "": Object.fromEntries(translations.map((translation) => [translation.msgid, translation])) }',
		'\t};',
		'\tgtBuilder.addTranslation(language, bundle);',
		'}',
		'var gt = gtBuilder.build();',
		'var t = gt.gettext.bind(gt);',
		'export { t };',
	].join('\n')
}

// The `data:` JSON imports of the rewritten source, by language.
function lazyLanguages(source) {
	const found = {}
	for (const match of source.matchAll(/"([\w@-]+)": \(\) => import\(\/\* webpackChunkName: "nextcloud-dialogs-l10n-\1" \*\/ "data:application\/json,([^"]*)"\)/g)) {
		found[match[1]] = JSON.parse(decodeURIComponent(match[2]))
	}
	return found
}

// Run the rewritten module against a stub builder; resolve the reader's import.
async function run(source, language) {
	const added = []
	const gt = { addTranslations: (bundle) => added.push(bundle), gettext: () => '' }
	const builder = {
		language,
		translations: {},
		addTranslation(lang, data) {
			this.translations[lang] = data
		},
		build: () => gt,
	}
	const body = source
		.replace(/^import .*$/m, '')
		.replace(/^export .*$/m, '')
		.replace(/import\((?:\/\*[^*]*\*\/ )?"(data:application\/json,[^"]*)"\)/g, (all, uri) => `Promise.resolve({ default: ${decodeURIComponent(uri.slice('data:application/json,'.length))} })`)
	const context = { getGettextBuilder: () => ({ detectLanguage: () => builder }), Object, Promise }
	vm.runInNewContext(body, context)
	await new Promise((resolve) => setImmediate(resolve))
	return { builder, added }
}

describe('dialogs-l10n-loader', () => {
	it('moves every language out of the chunk into its own lazy JSON module', () => {
		const out = splitDialogsL10n(chunk())
		expect(out).toContain('for (const data of []) {')
		expect(out).not.toContain('Ongedaan maken')
		const lazy = lazyLanguages(out)
		expect(Object.keys(lazy)).toEqual(['nl', 'pt_BR'])
		expect(lazy.nl).toEqual({
			headers: {},
			translations: { '': {
				Undo: { msgid: 'Undo', msgstr: ['Ongedaan maken'] },
				'Choose %n file': { msgid: 'Choose %n file', msgid_plural: 'Choose %n files', msgstr: ['Kies %n bestand', 'Kies %n bestanden'] },
			} },
		})
		expect(lazy.pt_BR.translations[''].Undo.msgstr).toEqual(['Desfazer\n\xA0'])
	})

	it('appends only the reader\'s language to the built gettext instance', async () => {
		const { builder, added } = await run(splitDialogsL10n(chunk()), 'nl')
		expect(builder.translations).toEqual({})
		expect(added).toHaveLength(1)
		expect(added[0].translations[''].Undo.msgstr).toEqual(['Ongedaan maken'])
	})

	it('loads nothing for a language the package has no strings for', async () => {
		const { added } = await run(splitDialogsL10n(chunk()), 'en')
		expect(added).toEqual([])
	})

	it('does not treat inherited object keys as languages', async () => {
		const { added } = await run(splitDialogsL10n(chunk()), 'constructor')
		expect(added).toEqual([])
	})

	it('passes a chunk of another shape through unchanged', () => {
		const other = 'export const x = 1'
		expect(splitDialogsL10n(other)).toBe(other)
		const twice = chunk() + '\n' + chunk()
		expect(splitDialogsL10n(twice)).toBe(twice)
		const notAList = chunk().replace('"language": "nl"', '"language": 1')
		expect(splitDialogsL10n(notAList)).toBe(notAList)
		const code = chunk().replace('for (const data of [', 'for (const data of [(globalThis.x = 1), ')
		expect(splitDialogsL10n(code)).toBe(code)
	})

	it('is the webpack loader entry', () => {
		expect(loader(chunk())).toBe(splitDialogsL10n(chunk()))
	})

	it('splits the installed @nextcloud/dialogs toast chunk and keeps its code', () => {
		const dir = path.join(__dirname, '..', '..', 'node_modules', '@nextcloud', 'dialogs', 'dist', 'chunks')
		const file = fs.readdirSync(dir).find((name) => /^toast-[\w-]+\.js$/.test(name))
		const source = fs.readFileSync(path.join(dir, file), 'utf8')
		const out = splitDialogsL10n(source)
		expect(out).not.toBe(source)
		// What stays in the eager chunk: the code without the lazy modules' text.
		expect(out.replace(/data:application\/json,[^"]*/g, '').length).toBeLessThan(source.length / 10)
		const lazy = lazyLanguages(out)
		expect(Object.keys(lazy).length).toBeGreaterThan(30)
		expect(lazy.nl.translations[''].Undo || lazy.nl.translations['']['Success: {message}']).toBeTruthy()
		const tail = source.slice(source.indexOf('var gt = gtBuilder.build();'))
		expect(out.endsWith(tail.slice(tail.indexOf('\n')))).toBe(true)
	})
})
