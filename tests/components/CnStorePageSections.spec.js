/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnStorePage draws its other sources as sections and hands a section card's
 * action to the app.
 *
 * @spec openspec/specs/store-page/spec.md#requirement-a-store-page-draws-its-other-sources-as-sections
 */

import { flushPromises, mount } from '@vue/test-utils'
import CnStorePage from '../../src/components/CnStorePage/CnStorePage.vue'

jest.mock('@nextcloud/auth', () => ({
	getCurrentUser: jest.fn(() => ({ uid: 'admin', isAdmin: true })),
}))
jest.mock('@nextcloud/dialogs', () => ({
	showError: jest.fn(),
	showSuccess: jest.fn(),
}))
jest.mock('@nextcloud/router', () => ({
	generateUrl: (p) => p,
}))

const github = { id: 'github', title: 'Apps on GitHub', url: '/apps/buildiq/api/shop/github/search', itemsPath: 'results' }

/**
 * Answer the store search and the section read by URL.
 *
 * @return {void}
 */
function stubFetch() {
	global.fetch = jest.fn((url) => Promise.resolve({
		ok: true,
		json: () => Promise.resolve(url.includes('/shop/github/')
			? { results: [{ id: 'gh1', title: 'Timesheets' }] }
			: { status: 'not_configured', results: [] }),
	}))
}

describe('CnStorePage sections', () => {
	beforeEach(stubFetch)

	it('draws each section from its own source, under the store results', async () => {
		const wrapper = mount(CnStorePage, { props: { app: 'buildiq', sections: [github] } })
		await flushPromises()
		await flushPromises()
		expect(global.fetch.mock.calls.some(([url]) => url.includes('/apps/buildiq/api/shop/github/search'))).toBe(true)
		const section = wrapper.find('[data-testid="store-section-github"]')
		expect(section.exists()).toBe(true)
		expect(section.text()).toContain('Apps on GitHub')
		expect(section.text()).toContain('Timesheets')
	})

	it('reads the sections from page.config when no prop is given, and skips one without an id or URL', async () => {
		const wrapper = mount(CnStorePage, { props: { app: 'buildiq', page: { config: { sections: [github, { title: 'No id', url: '/x' }, { id: 'nourl' }] } } } })
		await flushPromises()
		expect(wrapper.vm.resolvedSections.map((section) => section.id)).toEqual(['github'])
	})

	it('emits section-select with the section and the raw item', async () => {
		const wrapper = mount(CnStorePage, { props: { app: 'buildiq', sections: [github] } })
		await flushPromises()
		await flushPromises()
		await wrapper.find('[data-testid="store-section-action"]').trigger('click')
		expect(wrapper.emitted('section-select')[0][0]).toEqual({ section: 'github', item: { id: 'gh1', title: 'Timesheets' } })
	})

	it('draws no section when none is declared', async () => {
		const wrapper = mount(CnStorePage, { props: { app: 'buildiq' } })
		await flushPromises()
		expect(wrapper.find('.cn-store-section').exists()).toBe(false)
	})
})
