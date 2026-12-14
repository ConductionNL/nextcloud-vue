/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * No Dutch value in the library catalogue carries an em-dash. Dutch is the
 * primary language and house style bans the em-dash in user-facing text;
 * 24 values still had one (contact form, import dialog, RBAC tab, feature
 * request form, widget forms, icon browser), and 41 English source strings
 * too. Runs the real @nextcloud/l10n for a few of them, then reads every
 * Dutch value and every source string, so a new one fails here.
 */

import { translate as t } from '@nextcloud/l10n'
import fs from 'fs'
import path from 'path'
import nl from '../../l10n/nl.json'
import { registerTranslations } from '../../src/l10n/index.js'

const KEY = /\b[tn]\(\s*['"]nextcloud-vue['"]\s*,\s*(['"])((?:(?!\1)[^\\]|\\.)*)\1/g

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
		expect(t('nextcloud-vue', 'Required. Shown in the contact list.')).toBe('Verplicht. Wordt getoond in de contactenlijst.')
		expect(t('nextcloud-vue', 'Invalid URL. Use HTTP(S) or relative paths.')).toBe('Ongeldige URL. Gebruik HTTP(S) of een relatief pad.')
		expect(t('nextcloud-vue', 'Showing {shown} of {total}. Scroll for more, or type to search.', { shown: 50, total: 7000 }))
			.toBe('50 van 7000 getoond. Scroll voor meer, of typ om te zoeken.')
	})

	it('has no em-dash in any Dutch value', () => {
		const withDash = Object.entries(nl.translations)
			.filter(([, value]) => [].concat(value).some((form) => String(form).includes('—')))
			.map(([key]) => key)
		expect(withDash).toEqual([])
	})

	it('has no em-dash in any source string the library translates', () => {
		const files = []
		const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
			const full = path.join(dir, entry.name)
			if (entry.isDirectory()) {
				walk(full)
			} else if (/\.(vue|js|ts)$/.test(entry.name)) {
				files.push(full)
			}
		})
		walk(path.join(__dirname, '..', '..', 'src'))
		const withDash = files.flatMap((file) => [...fs.readFileSync(file, 'utf8').matchAll(KEY)]
			.map((m) => m[2])
			.filter((key) => key.includes('—'))
			.map((key) => `${path.basename(file)}: ${key}`))
		expect(withDash).toEqual([])
	})
})
