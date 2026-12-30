/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The published version of this library. The build writes it in place of the
 * placeholder (rollup.config.js, `libraryVersionStamp`); read from source it
 * stays a placeholder and libraryVersion() answers ''.
 *
 * @module utils/libraryVersion
 */

/** Filled in by the build. */
export const LIBRARY_VERSION = '__CN_NEXTCLOUD_VUE_VERSION__'

/**
 * @return {string} The version, for example `2.0.5`, or '' when running from source.
 *
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-offers-page-environment-and-app-data
 */
export function libraryVersion() {
	return /^\d/.test(LIBRARY_VERSION) ? LIBRARY_VERSION : ''
}
