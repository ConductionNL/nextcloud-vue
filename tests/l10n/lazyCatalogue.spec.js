import { register } from '@nextcloud/l10n'
import { registerTranslations } from '../../src/l10n/index.js'
import { loadCatalogue, loadedCatalogue } from '../__mocks__/l10nLoadersSync.js'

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
// src/l10n/loaders.js is mapped to this module in jest.config.js; here it
// behaves like the real one before the chunk arrived.
jest.mock('../__mocks__/l10nLoadersSync.js', () => ({
	loadedCatalogue: jest.fn(() => null),
	loadCatalogue: jest.fn(),
}))

describe('registerTranslations for an app not migrated yet', () => {
	afterEach(() => {
		register.mockClear()
		loadCatalogue.mockReset()
	})

	it('fetches only the reader\'s catalogue and registers it once it arrives', async () => {
		loadCatalogue.mockResolvedValue({ translations: { Save: 'Opslaan' }, plurals: {} })
		const ready = registerTranslations()
		expect(loadedCatalogue).toHaveBeenCalledWith('nl')
		expect(register).not.toHaveBeenCalled()
		await ready
		expect(loadCatalogue).toHaveBeenCalledTimes(1)
		expect(loadCatalogue).toHaveBeenCalledWith('nl')
		expect(register).toHaveBeenCalledWith('nextcloud-vue', { Save: 'Opslaan' })
	})

	it('registers English when the chunk cannot be fetched', async () => {
		loadCatalogue.mockRejectedValue(new Error('offline'))
		await registerTranslations()
		expect(register).toHaveBeenCalledTimes(1)
		expect(register.mock.calls[0][0]).toBe('nextcloud-vue')
	})

	it('registers at once from a catalogue this page already fetched', async () => {
		loadedCatalogue.mockReturnValueOnce({ translations: { Save: 'Opslaan' }, plurals: {} })
		registerTranslations()
		expect(register).toHaveBeenCalledWith('nextcloud-vue', { Save: 'Opslaan' })
		expect(loadCatalogue).not.toHaveBeenCalled()
	})
})
