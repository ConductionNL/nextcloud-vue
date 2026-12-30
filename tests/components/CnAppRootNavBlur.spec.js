/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A default-look shell keeps NcContent's tint but moves the backdrop blur to
 * the library navigation (the only see-through panel).
 *
 * @spec openspec/changes/default-look-nav-blur/specs/app-root/spec.md
 */
import { mount } from '@vue/test-utils'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { post: jest.fn().mockRejectedValue(new Error('no batch route')), get: jest.fn().mockRejectedValue(new Error('no theme route')) },
}))

const fs = require('fs')
const path = require('path')
const CnAppRoot = require('../../src/components/CnAppRoot/CnAppRoot.vue').default

const manifest = {
	version: '1.0.0',
	menu: [{ id: 'home', label: 'app.home', route: 'home' }],
	pages: [{ id: 'home', route: '/', type: 'index', title: 'app.home' }],
	dependencies: [],
}

function mountRoot(props = {}, slots = {}) {
	return mount(CnAppRoot, {
		propsData: { manifest, appId: 'testapp', requiresApps: [], ...props },
		mocks: { $route: { name: 'home' } },
		stubs: { 'router-view': { template: '<div class="router-view-stub" />' } },
		slots,
	})
}

const root = (wrapper) => wrapper.find('[data-testid="cn-app-root"]')
const sfc = fs.readFileSync(path.join(__dirname, '../../src/components/CnAppRoot/CnAppRoot.vue'), 'utf8')

describe('CnAppRoot — default-look navigation blur', () => {
	it('marks a default-look shell with the library navigation', () => {
		const wrapper = mountRoot()
		expect(root(wrapper).classes()).toContain('cn-app-root--nav-blur')
		expect(root(wrapper).classes()).not.toContain('cn-app-root--opaque-shell')
		expect(wrapper.find('[data-testid="cn-nav"]').classes()).toContain('cn-app-root__nav')
	})

	it('leaves the board look to the opaque shell', () => {
		const wrapper = mountRoot({ look: 'board' })
		expect(root(wrapper).classes()).not.toContain('cn-app-root--nav-blur')
		expect(root(wrapper).classes()).toContain('cn-app-root--opaque-shell')
	})

	it('leaves a custom #menu alone: NcContent keeps its blur', () => {
		const wrapper = mountRoot({}, { menu: '<div class="custom-menu" />' })
		expect(wrapper.find('.custom-menu').exists()).toBe(true)
		expect(root(wrapper).classes()).not.toContain('cn-app-root--nav-blur')
	})

	it('leaves a shell without navigation (hideMenu) alone', () => {
		const wrapper = mountRoot({ hideMenu: true })
		expect(root(wrapper).classes()).not.toContain('cn-app-root--nav-blur')
	})

	it('leaves the loading screen alone', () => {
		const wrapper = mountRoot({ isLoading: true })
		expect(root(wrapper).classes()).not.toContain('cn-app-root--nav-blur')
	})

	it('ships the rules: no blur on the root, the blur on the navigation', () => {
		const rootRule = sfc.match(/#content-vue\.cn-app-root--nav-blur\s*\{([^}]*)\}/)
		expect(rootRule).not.toBeNull()
		expect(rootRule[1]).toMatch(/(^|[^-])backdrop-filter:\s*none/)
		expect(rootRule[1]).toMatch(/-webkit-backdrop-filter:\s*none/)
		const navRule = sfc.match(/#content-vue\.cn-app-root--nav-blur \.cn-app-root__nav\s*\{([^}]*)\}/)
		expect(navRule).not.toBeNull()
		expect(navRule[1]).toMatch(/(^|[^-])backdrop-filter:\s*var\(--filter-background-blur, none\)/)
	})
})
