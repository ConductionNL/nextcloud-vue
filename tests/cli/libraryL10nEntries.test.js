const nl = require('../../l10n/nl.json')
const { LIBRARY_MARKER, libraryEntries } = require('../../scripts/library-l10n-entries.js')
const { LIBRARY_MARKER: RUNTIME_MARKER, pluralEntries } = require('../../src/l10n/index.js')

describe('libraryEntries', () => {
	it('uses the marker registerTranslations looks for', () => {
		expect(LIBRARY_MARKER).toBe(RUNTIME_MARKER)
		expect(libraryEntries('nl')[LIBRARY_MARKER]).toBe('1')
	})

	it('carries the Dutch translations and the plurals keyed as pluralEntries does', () => {
		const entries = libraryEntries('nl_NL')
		const [key, value] = Object.entries(nl.translations).find(([, v]) => typeof v === 'string' && v !== '')
		expect(entries[key]).toBe(value)
		for (const [id, forms] of Object.entries(pluralEntries(nl))) {
			expect(entries[id]).toEqual(forms)
		}
	})

	it('leaves English identity entries out', () => {
		const entries = libraryEntries('en')
		for (const [key, value] of Object.entries(entries)) {
			if (key !== LIBRARY_MARKER && typeof value === 'string') {
				expect(value).not.toBe(key)
			}
		}
	})

	it('gives a language without a catalogue only the marker', () => {
		expect(libraryEntries('xx')).toEqual({ [LIBRARY_MARKER]: '1' })
	})
})
