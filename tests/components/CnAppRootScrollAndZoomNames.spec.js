/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Two WCAG findings from learniq's full axe audit (30 Nov 2026), both in
 * shared components:
 *
 * - scrollable-region-focusable (2.1.1): CnAppRoot's content area scrolls,
 *   and on a read-only page (a detail with nothing to press) nothing inside
 *   it takes focus, so a keyboard user could not scroll it. The content area
 *   is focusable.
 * - label-content-name-mismatch (2.5.3): CnFlowDetail's reset-zoom button
 *   shows "100%" but was named "Reset zoom". Its name now contains the
 *   percentage it shows.
 */
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { h } from 'vue'

jest.mock('@nextcloud/capabilities', () => ({ getCapabilities: jest.fn(() => ({ openregister: {} })) }))
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: {
		get: jest.fn(() => Promise.resolve({ data: { results: [] } })),
		post: jest.fn(() => Promise.resolve({ data: {} })),
		put: jest.fn(() => Promise.resolve({ data: {} })),
		delete: jest.fn(() => Promise.resolve({ data: {} })),
	},
}))
jest.mock('@nextcloud/router', () => ({ generateUrl: jest.fn((u) => `/index.php${u}`) }))

const { useAppManifest } = require('../../src/composables/useAppManifest.js')
const { __resetAppStatusCacheForTests } = require('../../src/composables/useAppStatus.js')
const CnAppRoot = require('../../src/components/CnAppRoot/CnAppRoot.vue').default
const CnFlowDetail = require('../../src/components/CnFlowDetail/CnFlowDetail.vue').default

const interpolate = (app, s, vars) => String(s).replace(/{(\w+)}/g, (m, k) => (vars && k in vars ? String(vars[k]) : m))

describe('scrolling content and the reset-zoom button have keyboard and name support', () => {
	it('makes the app content area focusable, so a page without controls still scrolls by keyboard', async () => {
		__resetAppStatusCacheForTests()
		const { manifest } = useAppManifest({
			manifest: {
				version: '1.0.0',
				menu: [{ id: 'home', label: 'home', route: 'home', order: 1 }],
				pages: [{ id: 'home', route: '/', type: 'index', title: 'home' }],
				dependencies: [],
			},
		})
		const wrapper = mount(CnAppRoot, {
			propsData: { manifest: manifest.value, isLoading: false, appId: 'fixture-app', requiresApps: [], supportDialog: false },
			mocks: { $route: { name: 'home' } },
			stubs: { 'router-view': { render: () => h('p', 'Read-only text') } },
		})
		await wrapper.vm.$nextTick()
		await Promise.resolve()
		await wrapper.vm.$nextTick()

		// NcAppContent (a stub here) renders <main>; its attributes fall through.
		const main = wrapper.find('.stub.NcAppContent')
		expect(main.exists()).toBe(true)
		expect(main.attributes('tabindex')).toBe('0')
	})

	it('names the reset-zoom button with the percentage it shows', async () => {
		setActivePinia(createPinia())
		const wrapper = mount(CnFlowDetail, {
			global: { stubs: { CnGraphCanvas: true, NcEmptyContent: true, Sitemap: true }, mocks: { t: interpolate } },
		})
		wrapper.vm.store.flow = { id: 'f1', nodes: [], edges: [] }
		await wrapper.vm.$nextTick()

		const reset = wrapper.findAll('.stub.NcButton').find((b) => /^\d+%$/.test(b.text().trim()))
		expect(reset).toBeTruthy()
		const shown = reset.text().trim()
		expect(reset.attributes('aria-label')).toContain(shown)
		expect(reset.attributes('aria-label')).toBe(`Reset zoom from ${shown}`)
	})
})
