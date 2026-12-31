/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 */

import { isOptionalUnresolved, resolveFilterValue } from './resolveFilterTokens.js'

/**
 * A widget's content with each `@config.<key>` string (at any depth) filled
 * from the app config; an unset optional token (`@config.<key>?`) becomes ''
 * and an unset required one stays as written. Content without a token comes
 * back as the same object, so the widget is not handed a new one each render.
 *
 * @param {unknown} value The content, or a part of it.
 * @param {object} config The app config.
 * @return {unknown} The content with the config values in.
 * @spec openspec/specs/pl4-dashboard-config/spec.md#requirement-a-dashboard-widget-can-name-an-app-setting
 */
export function fillConfigTokens(value, config) {
	if (typeof value === 'string') {
		if (!value.startsWith('@config.')) {
			return value
		}
		const resolved = resolveFilterValue(value, { config })
		return isOptionalUnresolved(resolved) ? '' : resolved
	}
	if (Array.isArray(value)) {
		const filled = value.map((entry) => fillConfigTokens(entry, config))
		return filled.some((entry, index) => entry !== value[index]) ? filled : value
	}
	if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
		const entries = Object.entries(value).map(([key, entry]) => [key, fillConfigTokens(entry, config)])
		return entries.some(([key, entry]) => entry !== value[key]) ? Object.fromEntries(entries) : value
	}
	return value
}
