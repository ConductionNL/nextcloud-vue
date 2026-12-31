/**
 * The app's @nextcloud/axios client skips axios 1.21's async XSRF-TOKEN cookie
 * read, which delays every request until window.cookieStore answers.
 *
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 */

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { defaults: {} } }))

import axios from '@nextcloud/axios'
import { registerTranslations } from '../../src/l10n/index.js'
import { applyAxiosDefaults, applyUserLanguageHeader } from '../../src/utils/axiosDefaults.js'

describe('applyAxiosDefaults', () => {
	beforeEach(() => {
		axios.defaults = {}
	})

	it('turns the XSRF cookie read off on the shared client', () => {
		expect(applyAxiosDefaults()).toBe(true)
		expect(axios.defaults.withXSRFToken).toBe(false)
	})

	it('is idempotent', () => {
		applyAxiosDefaults()
		expect(applyAxiosDefaults()).toBe(true)
		expect(axios.defaults.withXSRFToken).toBe(false)
	})

	it('leaves an explicit app setting alone', () => {
		axios.defaults.withXSRFToken = true
		expect(applyAxiosDefaults()).toBe(false)
		expect(axios.defaults.withXSRFToken).toBe(true)
	})

	it('does nothing on a client without defaults', () => {
		axios.defaults = undefined
		expect(applyAxiosDefaults()).toBe(false)
	})

	it('runs as part of registerTranslations()', () => {
		registerTranslations()
		expect(axios.defaults.withXSRFToken).toBe(false)
	})
})

describe('applyUserLanguageHeader', () => {
	// The language is read from the page global: @nextcloud/l10n 4 is an ES module, whose exports cannot be spied on.
	const previous = globalThis._nc_l10n_language
	const setLanguage = (lang) => {
		globalThis._nc_l10n_language = lang
	}

	afterEach(() => {
		globalThis._nc_l10n_language = previous
	})

	it('sends the Nextcloud language as Accept-Language, as a BCP 47 tag', () => {
		setLanguage('en_GB')
		const client = { defaults: {} }
		expect(applyUserLanguageHeader(client)).toBe(true)
		expect(client.defaults.headers.common['Accept-Language']).toBe('en-GB')
	})

	it('leaves a header the app set alone', () => {
		setLanguage('nl')
		const client = { defaults: { headers: { common: { 'Accept-Language': 'de' } } } }
		expect(applyUserLanguageHeader(client)).toBe(false)
		expect(client.defaults.headers.common['Accept-Language']).toBe('de')
	})

	it('sends nothing when the page names no language', () => {
		setLanguage('')
		const client = { defaults: {} }
		expect(applyUserLanguageHeader(client)).toBe(false)
		expect(client.defaults.headers).toBeUndefined()
	})

	it('runs as part of registerTranslations()', () => {
		setLanguage('nl')
		axios.defaults = {}
		registerTranslations()
		expect(axios.defaults.headers.common['Accept-Language']).toBe('nl')
	})
})
