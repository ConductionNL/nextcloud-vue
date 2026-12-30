/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A page's widget renderers start loading when the page is known, not when
 * the grid first renders its cells.
 *
 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-pages-widget-renderers-load-as-soon-as-the-page-is-known
 */
import { dashboardWidgetRegistry, registerDashboardWidget } from '../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js'
import { lazyComponent } from '../../src/utils/lazyComponent.js'
import { pageWidgetDefs, preloadWidgetRenderers } from '../../src/utils/preloadWidgetRenderers.js'

describe('preloadWidgetRenderers', () => {
	const added = []
	function register(type, renderer) {
		registerDashboardWidget(type, { label: type, renderer })
		added.push(type)
	}

	afterEach(() => {
		for (const type of added.splice(0)) {
			delete dashboardWidgetRegistry[type]
		}
	})

	it('collects the widgets of the page and of its views', () => {
		const config = { widgets: [{ id: 'a', type: 'x' }, null], views: [{ widgets: [{ id: 'b', type: 'y' }] }, {}] }
		expect(pageWidgetDefs(config).map((def) => def.id)).toEqual(['a', 'b'])
		expect(pageWidgetDefs(null)).toEqual([])
		expect(pageWidgetDefs({ widgets: 'nope' })).toEqual([])
	})

	it('starts each lazy renderer once, and skips unknown types and eager renderers', async () => {
		const loader = jest.fn(() => Promise.resolve({ default: { name: 'Probe' } }))
		register('probe-lazy-widget', lazyComponent(loader, 'Probe'))
		register('probe-eager-widget', { name: 'Eager', render: () => null })
		const started = preloadWidgetRenderers({
			widgets: [
				{ id: 'one', type: 'probe-lazy-widget' },
				{ id: 'two', type: 'probe-lazy-widget' },
				{ id: 'three', type: 'probe-eager-widget' },
				{ id: 'four', type: 'not-registered-anywhere' },
				{ id: 'five' },
			],
			views: [{ widgets: [{ id: 'six', type: 'probe-lazy-widget' }] }],
		})
		expect(started).toEqual(['probe-lazy-widget'])
		await new Promise((resolve) => setTimeout(resolve, 0))
		expect(loader).toHaveBeenCalledTimes(1)
	})

	it('does nothing for a page without widgets', () => {
		expect(preloadWidgetRenderers(undefined)).toEqual([])
		expect(preloadWidgetRenderers({})).toEqual([])
	})
})
