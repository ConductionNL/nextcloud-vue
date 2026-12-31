/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * translateUnescaped: `translate` without HTML-escaping the placeholder values,
 * for text that is rendered through `{{ }}` (which escapes on its own).
 *
 * `@nextcloud/l10n` 2 and 3 read the options as the fifth argument, after a
 * count; version 4 reads them as the fourth. This puts them where the installed
 * version reads them, so a value such as "Q&A" is not escaped twice.
 *
 * @module utils/translateUnescaped
 */

import { translate } from '@nextcloud/l10n'

/** Whether `translate` reads its options as the fourth argument (`@nextcloud/l10n` 4). */
const TAKES_OPTIONS_FOURTH = translate.length <= 4

/**
 * Translate with `escape: false`.
 *
 * @param {string} app The app id.
 * @param {string} text The text, with `{placeholders}`.
 * @param {object} [placeholders] The placeholder values.
 * @return {string} The translated text.
 */
export function translateUnescaped(app, text, placeholders) {
	if (TAKES_OPTIONS_FOURTH) {
		return translate(app, text, placeholders, { escape: false })
	}
	return translate(app, text, placeholders, undefined, { escape: false })
}
