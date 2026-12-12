/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A group in the Settings foldout keeps its children: they render under it
 * as in the main list, and a page below one of them opens the foldout.
 *
 * @spec openspec/specs/settings-foldout-opens-on-its-active-entry/spec.md#requirement-a-group-in-the-settings-foldout-keeps-its-children
 */
import { mount } from '@vue/test-utils'
import { nextTick, reactive } from 'vue'
import CnAppNav from '../../src/components/CnAppNav/CnAppNav.vue'

jest.mock('@nextcloud/capabilities', () => ({
	getCapabilities: jest.fn(() => ({})),
}))

/**
 * The foldout as @nextcloud/vue draws it: a toggle carrying aria-expanded
 * that flips an open state the component keeps to itself.
 */
const FoldoutLikeTheLibrary = {
	name: 'NcAppNavigationSettings',
	data: () => ({ open: false }),
	template: '<div><div role="button" :aria-expanded="open ? \'true\' : \'false\'" @click="open = !open">Settings</div><div v-show="open"><slot /></div></div>',
}

const MANIFEST = {
	version: '1.0.0',
	pages: [
		{ id: 'Workspace', route: '/' },
		{ id: 'Administrations', route: '/administrations' },
		{ id: 'AccessGrants', route: '/access-grants' },
		{ id: 'Secret', route: '/secret' },
	],
	menu: [
		{ id: 'home', label: 'Home', route: 'Workspace', section: 'main' },
		{
			id: 'ConfiguratieGroup',
			label: 'Configuration',
			section: 'settings',
			order: 200,
			children: [
				{ id: 'AccessGrantsMenu', label: 'Access grants', route: 'AccessGrants', order: 2 },
				{ id: 'AdministrationsMenu', label: 'Administrations', route: 'Administrations', order: 1 },
				{ id: 'SecretMenu', label: 'Secret', route: 'Secret', order: 3, permission: 'secret' },
			],
		},
	],
}

/**
 * Mount the navigation on a route and let the foldout settle.
 *
 * @param {object} route The route.
 * @return {Promise<{wrapper: object, route: object}>}
 */
async function mountOn(route) {
	const live = reactive(route)
	const wrapper = mount(CnAppNav, {
		attachTo: document.body,
		props: { permissions: ['read'] },
		global: {
			provide: { cnManifest: MANIFEST, cnTranslate: (k) => k },
			mocks: { $route: live },
			stubs: { NcAppNavigationSettings: FoldoutLikeTheLibrary },
		},
	})
	await nextTick()
	await nextTick()
	return { wrapper, route: live }
}

/**
 * The menu entry ids rendered inside the Settings foldout, in order.
 *
 * @param {object} wrapper The mounted navigation.
 * @return {Array<string>}
 */
function foldoutEntries(wrapper) {
	return wrapper.findAll('[data-testid="cn-nav-settings"] [data-testid^="cn-nav-entry-"]')
		.map((el) => el.attributes('data-testid').replace('cn-nav-entry-', ''))
}

describe('CnAppNav: a group in the Settings foldout keeps its children', () => {
	afterEach(() => {
		document.body.innerHTML = ''
	})

	it('renders the group and, once opened, its visible children, ordered, in the foldout', async () => {
		const { wrapper } = await mountOn({ name: 'Workspace', path: '/', query: {} })
		await wrapper.find('[data-testid="cn-nav-settings"] [aria-expanded]').trigger('click')
		await nextTick()
		// Closed, the group builds no entries (app-nav: a closed menu group builds its entries when it opens).
		expect(foldoutEntries(wrapper)).toEqual(['ConfiguratieGroup'])
		wrapper.vm.setItemOpen(MANIFEST.menu[1], true)
		await nextTick()
		expect(foldoutEntries(wrapper)).toEqual(['ConfiguratieGroup', 'AdministrationsMenu', 'AccessGrantsMenu'])
	})

	it('folds the group: a route-less group title toggles it', async () => {
		const { wrapper } = await mountOn({ name: 'Workspace', path: '/', query: {} })
		const group = MANIFEST.menu[1]
		expect(wrapper.vm.isItemOpen(group)).toBe(false)
		wrapper.vm.onItemClick(group, { preventDefault: () => {} })
		expect(wrapper.vm.isItemOpen(group)).toBe(true)
		wrapper.vm.onItemClick(group, { preventDefault: () => {} })
		expect(wrapper.vm.isItemOpen(group)).toBe(false)
	})

	it('opens the foldout and the group on a child page', async () => {
		const { wrapper } = await mountOn({ name: 'Administrations', path: '/administrations', query: {} })
		expect(wrapper.vm.settingsHoldsActive).toBe(true)
		expect(wrapper.find('[data-testid="cn-nav-settings"] [aria-expanded]').attributes('aria-expanded')).toBe('true')
		expect(wrapper.vm.isItemOpen(MANIFEST.menu[1])).toBe(true)
	})

	it('builds the closed foldout\'s entries only when it first opens, and keeps them', async () => {
		const { wrapper } = await mountOn({ name: 'Workspace', path: '/', query: {} })
		const toggle = wrapper.find('[data-testid="cn-nav-settings"] [aria-expanded]')
		expect(wrapper.find('.cn-app-nav__settings-list').exists()).toBe(false)
		expect(foldoutEntries(wrapper)).toEqual([])
		await toggle.trigger('click')
		await nextTick()
		expect(wrapper.find('.cn-app-nav__settings-list').exists()).toBe(true)
		expect(foldoutEntries(wrapper)).toEqual(['ConfiguratieGroup'])
		await toggle.trigger('click')
		await nextTick()
		expect(toggle.attributes('aria-expanded')).toBe('false')
		expect(foldoutEntries(wrapper)).toEqual(['ConfiguratieGroup'])
	})

	it('builds the foldout\'s entries at once on a page it holds', async () => {
		const { wrapper } = await mountOn({ name: 'AccessGrants', path: '/access-grants', query: {} })
		expect(wrapper.find('.cn-app-nav__settings-list').exists()).toBe(true)
		expect(foldoutEntries(wrapper)).toContain('AccessGrantsMenu')
	})

	it('leaves the foldout closed on a page outside it', async () => {
		const { wrapper } = await mountOn({ name: 'Workspace', path: '/', query: {} })
		expect(wrapper.vm.settingsHoldsActive).toBe(false)
		expect(wrapper.find('[data-testid="cn-nav-settings"] [aria-expanded]').attributes('aria-expanded')).toBe('false')
	})
})
