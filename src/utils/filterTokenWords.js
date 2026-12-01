/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * filterTokenWords: an active filter value that is a token (`@me`,
 * `@myTeam`) or an operator (`IS NULL`, `IS NOT NULL`) in words, for a
 * filter chip. Such a value names no user or group, so a chip must not look
 * it up as one.
 *
 * @module utils/filterTokenWords
 * @spec openspec/changes/filter-token-chip-words/specs/active-filter-line-board-look/spec.md#requirement-a-token-or-operator-filter-value-is-named-in-words
 */

import { translate as t } from '@nextcloud/l10n'

const OPERATOR_RE = /^is\s+(not\s+)?null$/i

/**
 * The words for a token or operator filter value, or null for any other
 * value.
 *
 * @param {unknown} value The active filter value.
 * @return {string|null} The words, or null.
 * @spec openspec/changes/filter-token-chip-words/specs/active-filter-line-board-look/spec.md#requirement-a-token-or-operator-filter-value-is-named-in-words
 */
export function filterTokenWords(value) {
	const id = String(value ?? '').trim()
	if (id === '@me') {
		return t('nextcloud-vue', 'me')
	}
	if (id === '@myTeam') {
		return t('nextcloud-vue', 'my team')
	}
	const operator = OPERATOR_RE.exec(id)
	if (operator) {
		return operator[1] ? t('nextcloud-vue', 'set') : t('nextcloud-vue', 'not set')
	}
	return null
}

/**
 * Whether a filter value is a token (`@...`) or an operator (`IS [NOT]
 * NULL`): never a user or group id to look a name up for.
 *
 * @param {unknown} value The active filter value.
 * @return {boolean} True for a token or operator.
 * @spec openspec/changes/filter-token-chip-words/specs/active-filter-line-board-look/spec.md#requirement-a-token-or-operator-filter-value-is-named-in-words
 */
export function isFilterToken(value) {
	const id = String(value ?? '').trim()
	return id.charAt(0) === '@' || OPERATOR_RE.test(id)
}
