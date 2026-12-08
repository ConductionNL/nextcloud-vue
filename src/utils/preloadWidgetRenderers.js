/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * preloadWidgetRenderers: start loading a page's widget renderers when the
 * page is known, not when its cells first render.
 *
 * The built-in widget renderers are `lazyComponent()` loaders: each starts its
 * `import()` when its cell first renders. On a dashboard that is in the same
 * task as the grid's first render, so the chunks (warm cache hits) only run
 * after that render and the grid's first content-fit layout, and every widget
 * reads its data a few hundred milliseconds later than it could (pipelinq My
 * Work: ~910-1050 ms instead of ~760-790). Asked as soon as the route names
 * the page, the chunks run before that render and the cells mount with their
 * renderer already resolved.
 *
 * @module utils/preloadWidgetRenderers
 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-pages-widget-renderers-load-as-soon-as-the-page-is-known
 */

import { getWidgetTypeEntry } from '../components/CnWidgetGrid/dashboardWidgetRegistry.js'
import { loadLazyComponent } from './lazyComponent.js'
import { canonicalWidgetType } from './widgetTypeAliases.js'

/**
 * The widget definitions a page config names: `widgets` and the widgets of each of its `views`.
 *
 * @param {object|null|undefined} config The page's `config`.
 * @return {object[]} The widget definitions.
 */
export function pageWidgetDefs(config) {
	if (!config || typeof config !== 'object') {
		return []
	}
	const own = Array.isArray(config.widgets) ? config.widgets : []
	const views = Array.isArray(config.views) ? config.views : []
	return [...own, ...views.flatMap((view) => (view && Array.isArray(view.widgets) ? view.widgets : []))].filter((def) => def && typeof def === 'object')
}

/**
 * Start loading the registry renderer of every widget type a page config names,
 * each type once. A type the registry does not know (an app's own component, or
 * a registry that has not been filled yet) is skipped, and so is a renderer that
 * is not a `lazyComponent()` loader. Never throws: a failed load is reported by
 * the loader and retried by the cell itself.
 *
 * @param {object|null|undefined} config The page's `config`.
 * @return {string[]} The types whose renderer load was started.
 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-pages-widget-renderers-load-as-soon-as-the-page-is-known
 */
export function preloadWidgetRenderers(config) {
	const started = []
	const seen = new Set()
	for (const def of pageWidgetDefs(config)) {
		const type = typeof def.type === 'string' ? def.type : ''
		if (type === '' || seen.has(type)) {
			continue
		}
		seen.add(type)
		const entry = getWidgetTypeEntry(type) || getWidgetTypeEntry(canonicalWidgetType(type))
		const renderer = entry && entry.renderer
		if (!renderer || !renderer.__cnLazy) {
			continue
		}
		try {
			loadLazyComponent(renderer)
			started.push(type)
		} catch {
			// The cell loads it again when it renders.
		}
	}
	return started
}
