/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Registry-wide miniature check (shared-widget-gallery REQ-SWG-014, task 1.3).
 * Every library type offered in the gallery (it has a form) renders its
 * `sampleContent` with `preview: true` while the network is stubbed, and sends
 * no request. Task 1.3 gives every library type sample content; until it is
 * done, WITHOUT_SAMPLE lists the types still missing it. The list may only
 * shrink: a new type without sample content fails, and so does a listed type
 * that has gained it (take it off the list).
 */

import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import { dashboardWidgetRegistry } from '../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js'
import { loadLazyComponent } from '../../src/utils/lazyComponent.js'
import WITHOUT_SAMPLE from './miniatureRegistry.baseline.json'

import '../../src/index.js'

// The legacy aliases (`table`, `object-list`) sit on a surface no picker asks
// for, so no gallery ever offers them; `object-table` is the one shown.
const NO_PICKER_SURFACE = 'legacy'

function galleryTypes() {
	return Object.keys(dashboardWidgetRegistry)
		.filter((type) => dashboardWidgetRegistry[type].form !== null && dashboardWidgetRegistry[type].form !== undefined)
		.filter((type) => {
			const surfaces = dashboardWidgetRegistry[type].surfaces
			return !(Array.isArray(surfaces) && surfaces.length > 0 && surfaces.every((surface) => surface === NO_PICKER_SURFACE))
		})
		.sort()
}

describe('library widgets in the gallery', () => {
	it('every gallery type has sample content, except the shrinking baseline', () => {
		const missing = galleryTypes().filter((type) => !dashboardWidgetRegistry[type].sampleContent)
		expect(missing.filter((type) => !WITHOUT_SAMPLE.includes(type))).toEqual([])
		expect(WITHOUT_SAMPLE.filter((type) => !missing.includes(type))).toEqual([])
	})

	const withSample = () => galleryTypes().filter((type) => dashboardWidgetRegistry[type].sampleContent)

	it('renders each type with sample content in preview without a request', async () => {
		const requests = []
		for (const verb of ['get', 'post', 'put', 'patch', 'delete', 'request']) {
			if (typeof axios[verb] === 'function') {
				jest.spyOn(axios, verb).mockImplementation((...args) => {
					requests.push(String(args[0]))
					return Promise.resolve({ data: {} })
				})
			}
		}
		const fetchSpy = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({}) }))
		const realFetch = global.fetch
		global.fetch = fetchSpy
		try {
			for (const type of withSample()) {
				const entry = dashboardWidgetRegistry[type]
				const renderer = await loadLazyComponent(entry.renderer)
				const wrapper = mount(renderer, {
					props: { content: entry.sampleContent, preview: true, placement: { id: 0, widgetId: type, content: entry.sampleContent }, editMode: false },
				})
				await flushPromises()
				expect({ type, requests, fetched: fetchSpy.mock.calls.length }).toEqual({ type, requests: [], fetched: 0 })
				wrapper.unmount()
			}
		} finally {
			global.fetch = realFetch
			jest.restoreAllMocks()
		}
	})
})
