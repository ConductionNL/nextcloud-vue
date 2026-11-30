/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The browser tab title of a manifest-rendered page: the record, the page and
 * the title Nextcloud rendered for the app, so pages can be told apart
 * (WCAG 2.1 criterion 2.4.2 Page titled).
 *
 * @module utils/documentTitle
 * @spec openspec/changes/page-titles-name-the-page/specs/page-titles/spec.md#requirement-the-tab-title-names-the-page-req-pgt-001
 */

import { ENVIRONMENT_TITLE_PREFIX } from './environment.js'

/**
 * The environment prefix a title starts with, or ''.
 *
 * @param {string} title A document title.
 * @return {string} `[DEV]`, `[TEST]`, `[ACC]` or ''.
 * @spec openspec/changes/page-titles-name-the-page/specs/page-titles/spec.md#requirement-the-environment-prefix-stays-in-front-req-pgt-003
 */
export function environmentPrefixOf(title) {
	const text = typeof title === 'string' ? title : ''
	return Object.values(ENVIRONMENT_TITLE_PREFIX).find((prefix) => text.startsWith(`${prefix} `)) || ''
}

/**
 * A title without its environment prefix.
 *
 * @param {string} title A document title.
 * @return {string} The title as Nextcloud rendered it.
 * @spec openspec/changes/page-titles-name-the-page/specs/page-titles/spec.md#requirement-the-environment-prefix-stays-in-front-req-pgt-003
 */
export function withoutEnvironmentPrefix(title) {
	const text = typeof title === 'string' ? title : ''
	const prefix = environmentPrefixOf(text)
	return prefix ? text.slice(prefix.length + 1) : text
}

/**
 * Compose a document title: record, page, base, joined by " - ", the empty
 * parts left out, with the environment prefix of `current` kept in front.
 *
 * @param {object} parts The parts.
 * @param {string} [parts.record] The record's display name, on a detail page.
 * @param {string} [parts.page] The page's translated title.
 * @param {string} parts.base The title Nextcloud rendered, without a prefix.
 * @param {string} [current] The document title now, for its prefix.
 * @return {string} The title to set.
 * @spec openspec/changes/page-titles-name-the-page/specs/page-titles/spec.md#requirement-the-tab-title-names-the-page-req-pgt-001
 * @spec openspec/changes/page-titles-name-the-page/specs/page-titles/spec.md#requirement-a-detail-page-names-its-record-req-pgt-002
 */
export function composeDocumentTitle({ record = '', page = '', base = '' } = {}, current = '') {
	const clean = (value) => (typeof value === 'string' ? value.trim() : '')
	// A record named like its page ("Client - Client") adds nothing.
	const recordPart = clean(record) && clean(record) !== clean(page) ? clean(record) : ''
	const composed = [recordPart, clean(page), clean(base)].filter(Boolean).join(' - ')
	const prefix = environmentPrefixOf(current)
	return prefix ? `${prefix} ${composed}` : composed
}

/**
 * Write a composed title, only when it differs (the environment banner
 * watches the title and would otherwise see a write for nothing).
 *
 * @param {object} parts See {@link composeDocumentTitle}.
 * @return {void}
 * @spec openspec/changes/page-titles-name-the-page/specs/page-titles/spec.md#requirement-the-tab-title-names-the-page-req-pgt-001
 */
export function applyDocumentTitle(parts) {
	if (typeof document === 'undefined') {
		return
	}
	const wanted = composeDocumentTitle(parts, document.title)
	if (wanted && document.title !== wanted) {
		document.title = wanted
	}
}
