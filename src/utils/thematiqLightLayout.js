/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * thematiqDrawsTopBarBrand: whether thematiq's light layout is on for this page
 * (`--thematiq-light-layout: 1` on the root). thematiq then draws the brand at
 * the start of Nextcloud's top bar on every page, so a Conduction app leaves
 * the top bar brand to it (REVIEW-THEMATIQ 13, the same shell on every page).
 *
 * @module utils/thematiqLightLayout
 */

/**
 * Whether thematiq's light layout draws the top bar brand on this page.
 *
 * @spec openspec/changes/screens-brand-block-top-bar/specs/layout-components/spec.md#requirement-under-thematiqs-light-layout-the-top-bar-brand-is-thematiqs
 * @param {Document} [doc] The document to read; the current one by default.
 * @return {boolean} True when the root carries `--thematiq-light-layout: 1`.
 */
export function thematiqDrawsTopBarBrand(doc = typeof document !== 'undefined' ? document : undefined) {
	if (!doc || !doc.documentElement || typeof getComputedStyle !== 'function') {
		return false
	}
	try {
		return getComputedStyle(doc.documentElement).getPropertyValue('--thematiq-light-layout').trim() === '1'
	} catch {
		return false
	}
}
