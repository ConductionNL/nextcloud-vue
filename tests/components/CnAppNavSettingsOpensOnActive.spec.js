/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The Settings foldout is open on a page whose menu entry it holds, so the
 * current entry is visible; elsewhere it stays as the reader left it.
 *
 * @spec openspec/changes/settings-foldout-opens-on-its-active-entry/specs/settings-foldout-opens-on-its-active-entry/spec.md#requirement-the-settings-foldout-is-open-on-a-page-whose-entry-it-holds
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
		{ id: 'Store', route: '/store' },
		{ id: 'Reports', route: '/reports' },
		{ id: 'DashboardsReport', route: '/reports/dashboards' },
	],
	menu: [
		{ id: 'dashboards', label: 'Dashboards', route: 'Workspace', section: 'main' },
		{ id: 'StoreMenu', label: 'Marketplace', route: 'Store', section: 'settings', order: 92 },
		{ id: 'ReportsMenu', label: 'Reports', route: 'Reports', section: 'settings', order: 95 },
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
 * The foldout's toggle state.
 *
 * @param {object} wrapper The mounted navigation.
 * @return {string|null} The toggle's aria-expanded.
 */
function expanded(wrapper) {
	const toggle = wrapper.find('[data-testid="cn-nav-settings"] [aria-expanded]')
	return toggle.exists() ? toggle.attributes('aria-expanded') : null
}

describe('CnAppNav: the Settings foldout opens on its active entry', () => {
	afterEach(() => {
		document.body.innerHTML = ''
	})

	it('is open when the page loads on an entry it holds', async () => {
		const { wrapper } = await mountOn({ name: 'Store', path: '/store', query: {} })
		expect(wrapper.vm.settingsHoldsActive).toBe(true)
		expect(expanded(wrapper)).toBe('true')
	})

	it('is open on a page below an entry it holds', async () => {
		const { wrapper } = await mountOn({ name: 'DashboardsReport', path: '/reports/dashboards', query: {} })
		expect(wrapper.vm.isActive(MANIFEST.menu[2])).toBe(true)
		expect(expanded(wrapper)).toBe('true')
	})

	it('stays closed on a page whose entry is outside it', async () => {
		const { wrapper } = await mountOn({ name: 'Workspace', path: '/', query: {} })
		expect(wrapper.vm.settingsHoldsActive).toBe(false)
		expect(expanded(wrapper)).toBe('false')
	})

	it('opens when the route moves onto one of its entries, and is not closed when it leaves', async () => {
		const { wrapper, route } = await mountOn({ name: 'Workspace', path: '/', query: {} })
		expect(expanded(wrapper)).toBe('false')
		Object.assign(route, { name: 'Reports', path: '/reports' })
		await nextTick()
		await nextTick()
		await nextTick()
		expect(expanded(wrapper)).toBe('true')
		Object.assign(route, { name: 'Workspace', path: '/' })
		await nextTick()
		await nextTick()
		expect(expanded(wrapper)).toBe('true')
	})
})
