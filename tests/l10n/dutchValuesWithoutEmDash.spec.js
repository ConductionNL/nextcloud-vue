/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * No Dutch value in the library catalogue carries an em-dash. Dutch is the
 * primary language and house style bans the em-dash in user-facing text;
 * 24 values still had one (contact form, import dialog, RBAC tab, feature
 * request form, widget forms, icon browser). Runs the real @nextcloud/l10n
 * for a few of them, then reads every value, so a new one fails here.
 */

import { translate as t } from '@nextcloud/l10n'
import nl from '../../l10n/nl.json'
import { registerTranslations } from '../../src/l10n/index.js'

/**
 * Switch the l10n runtime to one language.
 *
 * @param {string} language The language.
 */
function setLanguage(language) {
	globalThis._nc_l10n_language = language
	registerTranslations()
}

describe('Dutch values without an em-dash', () => {
	afterEach(() => setLanguage('en'))

	it('renders the former em-dash strings in plain Dutch', () => {
		setLanguage('nl')
		expect(t('nextcloud-vue', 'Required — shown in the contact list.')).toBe('Verplicht. Wordt getoond in de contactenlijst.')
		expect(t('nextcloud-vue', 'Invalid URL — use HTTP(S) or relative paths.')).toBe('Ongeldige URL. Gebruik HTTP(S) of een relatief pad.')
		expect(t('nextcloud-vue', 'Showing {shown} of {total} — scroll for more, or type to search.', { shown: 50, total: 7000 }))
			.toBe('50 van 7000 getoond. Scroll voor meer, of typ om te zoeken.')
	})

	it('has no em-dash in any Dutch value', () => {
		const withDash = Object.entries(nl.translations)
			.filter(([, value]) => [].concat(value).some((form) => String(form).includes('—')))
			.map(([key]) => key)
		expect(withDash).toEqual([])
	})
})
