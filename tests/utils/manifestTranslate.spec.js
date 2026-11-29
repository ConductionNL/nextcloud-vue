/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/manifest-i18n-labels/tasks.md#task-2
 */
import { appCatalogHas, baseLanguage, createManifestTranslate, labelLang, memoTranslate } from '../../src/utils/manifestTranslate.js'

const i18n = {
	sourceLanguage: 'nl',
	languages: ['en', 'de'],
	labels: {
		en: { Vergunningen: 'Permits', 'Nieuwe aanvraag': 'New application', 'Hallo {name}': 'Hello {name}' },
		de: { Vergunningen: 'Genehmigungen' },
	},
}

function make({ language = 'en', manifest = { i18n }, translate } = {}) {
	const state = { language, manifest }
	const fn = createManifestTranslate({ getManifest: () => state.manifest, getLanguage: () => state.language, translate })
	return { fn, state }
}

describe('createManifestTranslate', () => {
	it('uses the manifest\'s translation for the language', () => {
		expect(make().fn('Vergunningen')).toBe('Permits')
	})

	it('falls back per label: a missing translation shows the written text, not a half-translated page', () => {
		const { fn } = make({ language: 'de' })
		expect(fn('Vergunningen')).toBe('Genehmigungen')
		expect(fn('Nieuwe aanvraag')).toBe('Nieuwe aanvraag')
	})

	it('en_GB falls back to the English table', () => {
		expect(make({ language: 'en_GB' }).fn('Vergunningen')).toBe('Permits')
	})

	it('the base-language table is tried after the exact one', () => {
		const manifest = { i18n: { ...i18n, labels: { ...i18n.labels, en_GB: { Vergunningen: 'Licences' } }, languages: ['en', 'en_GB', 'de'] } }
		expect(make({ language: 'en_GB', manifest }).fn('Vergunningen')).toBe('Licences')
		expect(make({ language: 'en_GB', manifest }).fn('Nieuwe aanvraag')).toBe('New application')
	})

	it('the source language skips the manifest and goes to the host translate', () => {
		const translate = jest.fn((text) => `host:${text}`)
		const { fn } = make({ language: 'nl', translate })
		expect(fn('Vergunningen')).toBe('host:Vergunningen')
		expect(translate).toHaveBeenCalledWith('Vergunningen', undefined)
	})

	it('a text the manifest lacks goes to the host translate, then to the text itself', () => {
		expect(make({ translate: (text) => (text === 'Overig' ? 'Other' : text) }).fn('Overig')).toBe('Other')
		expect(make({ translate: () => '' }).fn('Overig')).toBe('Overig')
		expect(make().fn('Overig')).toBe('Overig')
	})

	it('a text the host leaves untranslated goes to the library catalog before the text itself', () => {
		const library = (text) => (text === 'Open AI chat' ? 'AI-chat openen' : text)
		const state = { language: 'nl', manifest: { i18n } }
		const fn = createManifestTranslate({ getManifest: () => state.manifest, getLanguage: () => state.language, translate: (text) => text, library })
		expect(fn('Open AI chat')).toBe('AI-chat openen')
		expect(fn('Vergunningen')).toBe('Vergunningen')
		expect(createManifestTranslate({ getManifest: () => null, getLanguage: () => 'nl', translate: () => 'Bestemming', library }).lookup('Open AI chat').text).toBe('Bestemming')
	})

	it('a host translation that reads the same as its key stands, and the library catalog is not asked', () => {
		// pipelinq nl "Open" -> "Open" (the status); the library's "Open" is the verb "Openen".
		const library = (text) => (text === 'Open' ? 'Openen' : text)
		const hostKnows = new Set(['Open'])
		const fn = createManifestTranslate({
			getManifest: () => null,
			getLanguage: () => 'nl',
			translate: (text) => text,
			hasTranslation: (text) => hostKnows.has(text),
			library,
		})
		expect(fn('Open')).toBe('Open')
		expect(fn.fellBack('Open')).toBe(false)
		// A text the host does not know still reaches the library.
		hostKnows.delete('Open')
		expect(fn('Open')).toBe('Openen')
	})

	it('reads whether an app catalog holds a text from Nextcloud\'s l10n registry', () => {
		window._oc_l10n_registry_translations = { pipelinq: { Open: 'Open' } }
		expect(appCatalogHas('pipelinq', 'Open')).toBe(true)
		expect(appCatalogHas('pipelinq', 'Close')).toBe(false)
		expect(appCatalogHas('dossiq', 'Open')).toBe(false)
		delete window._oc_l10n_registry_translations
		expect(appCatalogHas('pipelinq', 'Open')).toBe(false)
	})

	it('fills placeholders, in a manifest translation and in the host\'s answer', () => {
		expect(make().fn('Hallo {name}', { name: 'Jan' })).toBe('Hello Jan')
		expect(make({ language: 'de', translate: (t, v) => t.replace('{name}', v.name) }).fn('Dag {name}', { name: 'Jan' })).toBe('Dag Jan')
	})

	it('without an i18n block nothing new happens: the host translate runs', () => {
		const { fn } = make({ manifest: {}, translate: (t) => t.toUpperCase() })
		expect(fn('abc')).toBe('ABC')
		expect(fn.fellBack('abc')).toBe(false)
	})

	it('reads the live manifest on each call (an edit shows at once)', () => {
		const { fn, state } = make()
		expect(fn('Nieuwe aanvraag')).toBe('New application')
		state.manifest = { i18n: { ...i18n, labels: { en: { 'Nieuwe aanvraag': 'New request' } } } }
		expect(fn('Nieuwe aanvraag')).toBe('New request')
	})

	it('language changes are picked up too', () => {
		const { fn, state } = make()
		expect(fn('Vergunningen')).toBe('Permits')
		state.language = 'de'
		expect(fn('Vergunningen')).toBe('Genehmigungen')
	})

	it('reports whether a label fell back to the written text in another language', () => {
		const { fn } = make()
		expect(fn.fellBack('Vergunningen')).toBe(false)
		expect(fn.fellBack('Overig')).toBe(true)
		expect(make({ language: 'nl' }).fn.fellBack('Overig')).toBe(false)
		expect(fn.sourceLanguage).toBe('nl')
	})
})

describe('memoTranslate', () => {
	afterEach(() => {
		delete globalThis._oc_l10n_registry_translations
	})

	it('asks the host and the library once per label, however often the label renders', () => {
		const host = jest.fn((text) => text)
		const library = jest.fn((text) => (text === 'Open AI chat' ? 'AI-chat openen' : text))
		const fn = createManifestTranslate({ getManifest: () => null, getLanguage: () => 'nl', translate: host, library })
		for (let i = 0; i < 5; i++) {
			expect(fn('Open AI chat')).toBe('AI-chat openen')
			expect(fn('Zaken')).toBe('Zaken')
		}
		expect(host).toHaveBeenCalledTimes(2)
		expect(library).toHaveBeenCalledTimes(2)
	})

	it('a call with placeholders always goes through', () => {
		const host = jest.fn((text, vars) => text.replace('{n}', vars.n))
		const memo = memoTranslate(host, () => 'nl')
		expect(memo('{n} zaken', { n: 3 })).toBe('3 zaken')
		expect(memo('{n} zaken', { n: 4 })).toBe('4 zaken')
		expect(host).toHaveBeenCalledTimes(2)
	})

	it('starts over when the language changes', () => {
		const state = { language: 'nl' }
		const memo = memoTranslate((text) => text + '@' + state.language, () => state.language)
		expect(memo('Zaken')).toBe('Zaken@nl')
		state.language = 'de'
		expect(memo('Zaken')).toBe('Zaken@de')
	})

	it('starts over when a catalog is registered or replaced', () => {
		globalThis._oc_l10n_registry_translations = { dossiq: {} }
		const lookup = (text) => globalThis._oc_l10n_registry_translations.dossiq?.[text] ?? text
		const memo = memoTranslate(lookup, () => 'nl')
		expect(memo('Cases')).toBe('Cases')
		globalThis._oc_l10n_registry_translations = { ...globalThis._oc_l10n_registry_translations, dossiq: { Cases: 'Zaken' } }
		expect(memo('Cases')).toBe('Zaken')
		globalThis._oc_l10n_registry_translations['nextcloud-vue'] = {}
		globalThis._oc_l10n_registry_translations.dossiq = { Cases: 'Dossiers' }
		expect(memo('Cases')).toBe('Dossiers')
	})
})

describe('labelLang', () => {
	it('gives the source language only for a fallback', () => {
		const { fn } = make()
		expect(labelLang(fn, 'Overig')).toBe('nl')
		expect(labelLang(fn, 'Vergunningen')).toBeNull()
		expect(labelLang((k) => k, 'x')).toBeNull()
		expect(labelLang(null, 'x')).toBeNull()
	})
})

describe('baseLanguage', () => {
	it('drops the region', () => {
		expect(baseLanguage('en_GB')).toBe('en')
		expect(baseLanguage('pt-BR')).toBe('pt')
		expect(baseLanguage('nl')).toBe('nl')
	})
})
