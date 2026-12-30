/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A closed menu group builds its child entries only when it opens: on a page
 * load only open groups (and the group holding the current page) build their
 * children, a closed group keeps its collapse toggle, and opening it lists its
 * children in manifest order.
 *
 * @spec openspec/specs/app-nav/spec.md#requirement-a-closed-menu-group-builds-its-entries-when-it-opens
 */
import { mount } from '@vue/test-utils'
import { nextTick, reactive } from 'vue'
import CnAppNav from '../../src/components/CnAppNav/CnAppNav.vue'

jest.mock('@nextcloud/capabilities', () => ({
	getCapabilities: jest.fn(() => ({})),
}))

const MANIFEST = {
	version: '1.0.0',
	pages: [
		{ id: 'Registers', route: '/registers' },
		{ id: 'Schemas', route: '/schemas' },
		{ id: 'Organisations', route: '/organisations' },
		{ id: 'Sources', route: '/sources' },
		{ id: 'Webhooks', route: '/webhooks' },
	],
	menu: [
		{
			id: 'DataGroup',
			label: 'Data',
			order: 1,
			children: [
				{ id: 'SchemasMenu', label: 'Schemas', route: 'Schemas', order: 2 },
				{ id: 'RegistersMenu', label: 'Registers', route: 'Registers', order: 1 },
			],
		},
		{
			id: 'SettingsGroup',
			label: 'Settings',
			order: 2,
			children: [
				{ id: 'WebhooksMenu', label: 'Webhooks', route: 'Webhooks', order: 3 },
				{ id: 'OrganisationsMenu', label: 'Organisations', route: 'Organisations', order: 1 },
				{ id: 'SourcesMenu', label: 'Sources', route: 'Sources', order: 2 },
			],
		},
	],
}

/**
 * Mount the navigation on a route.
 *
 * @param {object} route The route.
 * @return {Promise<object>} The mounted navigation.
 */
async function mountOn(route) {
	const wrapper = mount(CnAppNav, {
		attachTo: document.body,
		props: { permissions: ['read'] },
		global: {
			provide: { cnManifest: MANIFEST, cnTranslate: (k) => k },
			mocks: { $route: reactive(route) },
		},
	})
	await nextTick()
	await nextTick()
	return wrapper
}

/**
 * The menu entry ids the navigation built, in document order.
 *
 * @param {object} wrapper The mounted navigation.
 * @return {Array<string>}
 */
function builtEntries(wrapper) {
	return wrapper.findAll('[data-testid^="cn-nav-entry-"]')
		.map((el) => el.attributes('data-testid').replace('cn-nav-entry-', ''))
}

describe('CnAppNav: a closed menu group builds its entries when it opens', () => {
	afterEach(() => {
		document.body.innerHTML = ''
	})

	it('builds only the open group\'s children on page load', async () => {
		const wrapper = await mountOn({ name: 'Registers', path: '/registers', query: {} })
		expect(builtEntries(wrapper)).toEqual(['DataGroup', 'RegistersMenu', 'SchemasMenu', 'SettingsGroup'])
	})

	it('keeps the collapse toggle on the closed group', async () => {
		const wrapper = await mountOn({ name: 'Registers', path: '/registers', query: {} })
		// @nextcloud/vue draws the chevron when allowCollapse is set AND a default slot is passed.
		const settings = wrapper.findAllComponents({ name: 'NcAppNavigationItem' })
			.find((c) => c.vm.$attrs['data-testid'] === 'cn-nav-entry-SettingsGroup')
		expect(settings).toBeDefined()
		expect(settings.vm.$attrs.allowCollapse).toBe(true)
		expect(settings.vm.$attrs.open).toBe(false)
		expect(typeof settings.vm.$slots.default).toBe('function')
	})

	it('lists the children, in manifest order, once the group opens', async () => {
		const wrapper = await mountOn({ name: 'Registers', path: '/registers', query: {} })
		wrapper.vm.setItemOpen(MANIFEST.menu[1], true)
		await nextTick()
		expect(builtEntries(wrapper)).toEqual([
			'DataGroup',
			'RegistersMenu',
			'SchemasMenu',
			'SettingsGroup',
			'OrganisationsMenu',
			'SourcesMenu',
			'WebhooksMenu',
		])
	})

	it('builds a closed group\'s children when the current page is one of them', async () => {
		const wrapper = await mountOn({ name: 'Webhooks', path: '/webhooks', query: {} })
		expect(builtEntries(wrapper)).toContain('WebhooksMenu')
		expect(builtEntries(wrapper)).not.toContain('RegistersMenu')
	})
})
