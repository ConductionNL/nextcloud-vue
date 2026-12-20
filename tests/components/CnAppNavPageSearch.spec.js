/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The page search at the top of CnAppNav (`pageSearch` prop, `nav.pageSearch`
 * in the manifest): finds every menu entry by its name, entries inside groups
 * included, a second way to a page beside the menu (WCAG 2.1 SC 2.4.5).
 */
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnAppNav from '../../src/components/CnAppNav/CnAppNav.vue'
import { validateManifest } from '../../src/utils/validateManifest.js'

jest.mock('@nextcloud/capabilities', () => ({
	getCapabilities: jest.fn(() => ({})),
}))

const menu = [
	{ id: 'dashboard', label: 'Dashboard', route: 'dashboard' },
	{
		id: 'people',
		label: 'People',
		route: 'people',
		children: [
			{ id: 'staff', label: 'Staff', route: 'staff' },
			{ id: 'pupils', label: 'Pupils', route: 'pupils' },
			{ id: 'empty', label: 'Nothing here yet', type: 'hint' },
		],
	},
	{ id: 'settings', label: 'Personal settings', action: 'user-settings' },
]

/**
 * @param {object} [options] `nav`, `propsData`.
 * @return {object} The mounted wrapper.
 */
function mountNav({ nav, propsData = {} } = {}) {
	const manifest = { version: '1.0.0', pages: [], menu, ...(nav ? { nav } : {}) }
	return mount(CnAppNav, {
		propsData,
		global: {
			provide: { cnManifest: manifest, cnTranslate: (k) => k },
			mocks: { $route: { name: 'dashboard', path: '/' }, $router: { resolve: () => ({ href: '#' }), push: jest.fn() } },
		},
	})
}

/**
 * Type into the page search.
 *
 * @param {object} wrapper The nav.
 * @param {string} text What to type.
 * @return {Promise<void>}
 */
async function search(wrapper, text) {
	await wrapper.find('[data-testid="cn-nav-page-search"] input').setValue(text)
	await nextTick()
}

const resultNames = (wrapper) => wrapper.findAll('[data-testid^="cn-nav-page-result-"]').map((r) => r.attributes('data-testid').replace('cn-nav-page-result-', ''))

describe('CnAppNav page search', () => {
	it('is off unless asked, so an existing navigation is unchanged', () => {
		expect(mountNav().find('[data-testid="cn-nav-page-search"]').exists()).toBe(false)
	})

	it('finds an entry inside a group by its name, named with its group', async () => {
		const wrapper = mountNav({ nav: { pageSearch: true } })
		await search(wrapper, 'staf')
		expect(resultNames(wrapper)).toEqual(['staff'])
		expect(wrapper.find('[data-testid="cn-nav-page-result-staff"]').attributes('name')).toBe('People: Staff')
		expect(wrapper.find('[data-testid="cn-nav-page-search-status"]').text()).toBe('1 page found')
	})

	it('finds a group by its name and its children through it', async () => {
		const wrapper = mountNav({ propsData: { pageSearch: true } })
		await search(wrapper, 'people')
		expect(resultNames(wrapper)).toEqual(['people', 'staff', 'pupils'])
	})

	it('leaves out hints and action entries, which lead to no page', async () => {
		const wrapper = mountNav({ nav: { pageSearch: true } })
		await search(wrapper, 'e')
		expect(resultNames(wrapper)).not.toContain('empty')
		expect(resultNames(wrapper)).not.toContain('settings')
	})

	it('says so when nothing matches, and shows nothing while empty', async () => {
		const wrapper = mountNav({ nav: { pageSearch: true } })
		expect(wrapper.find('[data-testid="cn-nav-page-search-status"]').exists()).toBe(false)
		await search(wrapper, 'zzz')
		expect(resultNames(wrapper)).toEqual([])
		expect(wrapper.find('[data-testid="cn-nav-page-search-status"]').text()).toBe('No page found')
	})

	it('lets the prop switch off what the manifest switches on', () => {
		const wrapper = mountNav({ nav: { pageSearch: true }, propsData: { pageSearch: false } })
		expect(wrapper.find('[data-testid="cn-nav-page-search"]').exists()).toBe(false)
	})

	it('accepts nav.pageSearch in a manifest', () => {
		const result = validateManifest({ version: '1.0.0', menu: [], pages: [], nav: { pageSearch: true } })
		expect(result.errors).toEqual([])
	})
})
