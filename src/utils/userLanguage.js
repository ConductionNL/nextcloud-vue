/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 */

import { getLanguage } from '@nextcloud/l10n'

/**
 * The signed-in user's Nextcloud language as a BCP 47 tag (`nl`, `en-GB`), or
 * '' when the page does not say.
 *
 * OpenRegister answers a translatable value in the language the request asks
 * for (`?_lang`, then `Accept-Language`, then the register default). Without a
 * header of its own a request carries the browser's languages, so a reader whose
 * Nextcloud is Dutch but whose browser is English got English status names under
 * Dutch labels. This tag is what the app asks for instead.
 *
 * @return {string} The tag, or ''.
 * @spec openspec/specs/api-reads-in-the-users-language/spec.md#requirement-the-apps-requests-ask-for-the-users-nextcloud-language
 */
export function userLanguageTag() {
	let language
	try {
		language = typeof getLanguage === 'function' ? String(getLanguage() || '') : ''
	} catch {
		language = ''
	}
	return /^[A-Za-z]{2,3}([-_][A-Za-z0-9]{2,8})*$/.test(language) ? language.replace(/_/g, '-') : ''
}
