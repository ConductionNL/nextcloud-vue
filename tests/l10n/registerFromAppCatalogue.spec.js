import { register } from '@nextcloud/l10n'
import { LIBRARY_MARKER, mergedAppCatalogue, registerTranslations } from '../../src/l10n/index.js'

jest.mock('@nextcloud/l10n', () => ({
	getLanguage: jest.fn(() => 'nl'),
	register: jest.fn(),
}))
jest.mock('../../src/utils/axiosDefaults.js', () => ({
	applyAxiosDefaults: jest.fn(),
	applyOpenRegisterApiVersioning: jest.fn(),
	applyOpenRegisterListReadBatching: jest.fn(),
	applyUserLanguageHeader: jest.fn(),
}))

describe('registerTranslations from the app catalogue', () => {
	afterEach(() => {
		delete globalThis._oc_l10n_registry_translations
		register.mockClear()
	})

	it('registers the library strings from a migrated app catalogue', () => {
		const catalogue = { [LIBRARY_MARKER]: '1', Save: 'Opslaan' }
		globalThis._oc_l10n_registry_translations = { myapp: catalogue }
		registerTranslations({ appId: 'myapp' })
		expect(register).toHaveBeenCalledWith('nextcloud-vue', catalogue)
	})

	it('falls back to the bundled catalogue when the app was not migrated', () => {
		globalThis._oc_l10n_registry_translations = { myapp: { Save: 'Opslaan' } }
		registerTranslations({ appId: 'myapp' })
		const [, entries] = register.mock.calls[0]
		expect(entries[LIBRARY_MARKER]).toBeUndefined()
		expect(Object.keys(entries).length).toBeGreaterThan(100)
	})

	it('keeps the call without arguments working', () => {
		registerTranslations()
		expect(register).toHaveBeenCalledTimes(1)
	})

	it('reads nothing without an app id', () => {
		expect(mergedAppCatalogue(undefined)).toBeNull()
		expect(mergedAppCatalogue('')).toBeNull()
	})
})
