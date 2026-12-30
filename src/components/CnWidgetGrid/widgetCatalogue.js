/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 */

import { translate as t } from '@nextcloud/l10n'
import { dashboardWidgetRegistry, widgetDefaultSize, widgetTypeAllowsSurface } from './dashboardWidgetRegistry.js'

/**
 * Build `CnWidgetPicker` cards from the widget registry (shared-widget-gallery
 * REQ-SWG-012). One card per registered type that has a form and is listed
 * for `surface` or one of `alsoFrom`; with `include`, only those types.
 *
 * A type listed only for a surface in `alsoFrom` is returned unavailable, and
 * with `host: 'public'` so is every type whose `public` is not `true`.
 * Unavailable cards are never left out: they come after every available one.
 *
 * ```js
 * const cards = widgetCatalogue({ surface: 'portal-page', host: 'public', alsoFrom: ['portal-mijn'] })
 * ```
 *
 * @param {object} [options] What to build.
 * @param {string} [options.surface] The surface the page is. Default `app-dashboard`.
 * @param {string} [options.host] `public` for an anonymous host such as a portal page.
 * @param {string[]} [options.include] Only these types.
 * @param {string[]} [options.alsoFrom] Surfaces whose types are shown greyed.
 * @return {Array<{type: string, title: string, line: string, kind: string, icon: string, synonyms: string[], size: {w: number, h: number}, miniature: string, unavailable?: {reason: string}}>} The cards.
 * @spec openspec/changes/shared-widget-gallery/specs/cn-widget-library/spec.md#requirement-widgetcatalogue-builds-picker-cards-from-the-registry-req-swg-012
 */
export function widgetCatalogue({ surface = 'app-dashboard', host = '', include = null, alsoFrom = [] } = {}) {
	const isPublic = host === 'public'
	const reason = isPublic ? t('nextcloud-vue', 'Not on a public page') : t('nextcloud-vue', 'Not available here')
	const others = Array.isArray(alsoFrom) ? alsoFrom : []
	const only = Array.isArray(include) ? new Set(include) : null
	const available = []
	const greyed = []
	for (const type of Object.keys(dashboardWidgetRegistry)) {
		const entry = dashboardWidgetRegistry[type]
		if (!entry || entry.form === null || entry.form === undefined || (only && !only.has(type))) {
			continue
		}
		const here = widgetTypeAllowsSurface(entry, surface)
		if (!here && !others.some((other) => widgetTypeAllowsSurface(entry, other))) {
			continue
		}
		const card = {
			type,
			title: String(entry.displayName || type),
			line: String(entry.description || ''),
			kind: String(entry.kind || 'content'),
			icon: String(entry.icon || ''),
			synonyms: Array.isArray(entry.synonyms) ? entry.synonyms.map(String) : [],
			size: widgetDefaultSize(type),
			miniature: type,
		}
		if (!here || (isPublic && entry.public !== true)) {
			greyed.push({ ...card, unavailable: { reason } })
		} else {
			available.push(card)
		}
	}
	return [...available, ...greyed]
}
