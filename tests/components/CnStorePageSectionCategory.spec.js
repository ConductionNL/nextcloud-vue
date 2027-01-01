/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnStorePage offers one category filter that narrows every section.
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

const builtin = { id: 'builtin', title: 'Built-in templates', url: '/apps/buildiq/api/builtin', itemsPath: 'results' }
const github = { id: 'github', title: 'Apps on GitHub', url: '/apps/buildiq/api/github', itemsPath: 'results' }

/**
 * Answer the store search and each section read by URL.
 *
 * @param {object} answers Section results by a URL fragment.
 * @return {void}
 */
function stubFetch(answers) {
	global.fetch = jest.fn((url) => {
		const key = Object.keys(answers).find((fragment) => url.includes(fragment))
		return Promise.resolve({
			ok: true,
			json: () => Promise.resolve(key ? { results: answers[key] } : { status: 'not_configured', results: [] }),
		})
	})
}

/**
 * Mount the page over the two sections and let every read settle.
 *
 * @return {Promise<object>} The wrapper.
 */
async function mountPage() {
	const wrapper = mount(CnStorePage, { props: { app: 'buildiq', sections: [builtin, github] } })
	await flushPromises()
	await flushPromises()
	return wrapper
}

/**
 * The card titles of one section.
 *
 * @param {object} wrapper The page wrapper.
 * @param {string} id The section id.
 * @return {string[]} The titles.
 */
function titles(wrapper, id) {
	return wrapper.find(`[data-testid="store-section-${id}"]`)
		.findAll('[data-testid="store-section-card"] h3')
		.map((title) => title.text())
}

describe('CnStorePage section category filter', () => {
	it('offers the categories of every section once, sorted', async () => {
		stubFetch({
			'/api/builtin': [
				{ id: 'b1', title: 'Permit Tracker', category: 'government' },
				{ id: 'b2', title: 'Onboarding', category: 'hr' },
			],
			'/api/github': [{ id: 'g1', title: 'Timesheets', category: 'hr' }],
		})
		const wrapper = await mountPage()
		expect(wrapper.vm.sectionCategoryOptions).toEqual(['government', 'hr'])
		expect(wrapper.find('[data-testid="store-section-category"]').exists()).toBe(true)
	})

	it('narrows every section to the chosen category, and all show again when it is cleared', async () => {
		stubFetch({
			'/api/builtin': [
				{ id: 'b1', title: 'Permit Tracker', category: 'government' },
				{ id: 'b2', title: 'Onboarding', category: 'hr' },
			],
			'/api/github': [
				{ id: 'g1', title: 'Timesheets', category: 'hr' },
				{ id: 'g2', title: 'Council minutes', category: 'government' },
			],
		})
		const wrapper = await mountPage()

		wrapper.vm.sectionCategory = 'hr'
		await flushPromises()
		expect(titles(wrapper, 'builtin')).toEqual(['Onboarding'])
		expect(titles(wrapper, 'github')).toEqual(['Timesheets'])

		wrapper.vm.sectionCategory = ''
		await flushPromises()
		expect(titles(wrapper, 'builtin')).toEqual(['Permit Tracker', 'Onboarding'])
		expect(titles(wrapper, 'github')).toEqual(['Timesheets', 'Council minutes'])
	})

	it('keeps a chosen category in the options when no section has items in it any more', async () => {
		stubFetch({ '/api/builtin': [{ id: 'b1', title: 'Permit Tracker', category: 'government' }] })
		const wrapper = await mountPage()
		wrapper.vm.sectionCategory = 'archive'
		await flushPromises()
		expect(wrapper.vm.sectionCategoryOptions).toEqual(['archive', 'government'])
	})

	it('draws no category filter when no section item carries a category', async () => {
		stubFetch({ '/api/builtin': [{ id: 'b1', title: 'Permit Tracker' }] })
		const wrapper = await mountPage()
		expect(wrapper.vm.sectionCategoryOptions).toEqual([])
		expect(wrapper.find('[data-testid="store-section-category"]').exists()).toBe(false)
	})
})
