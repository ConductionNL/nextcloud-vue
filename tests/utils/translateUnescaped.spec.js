/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

import { translateUnescaped } from '../../src/utils/translateUnescaped.js'

describe('translateUnescaped', () => {
	it('leaves an ampersand in a placeholder value as it is', () => {
		expect(translateUnescaped('nextcloud-vue', 'Open "{title}"', { title: 'Q&A' })).toBe('Open "Q&A"')
	})

	it('leaves quotes and ampersands in a value for the template to escape', () => {
		expect(translateUnescaped('nextcloud-vue', 'Hello {name}', { name: 'Tom & "Jerry"' })).toBe('Hello Tom & "Jerry"')
	})

	it('returns an untranslated text with its placeholders filled in', () => {
		expect(translateUnescaped('nextcloud-vue', 'Not in {where}', { where: 'the catalogue' })).toBe('Not in the catalogue')
	})
})
