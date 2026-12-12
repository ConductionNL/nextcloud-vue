/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A board-look shell whose panels cover the content area drops NcContent's
 * backdrop blur (it cannot show, and a covered blur still costs every frame).
 *
 * @spec openspec/specs/app-root/spec.md#requirement-a-board-look-shell-draws-no-backdrop-blur-it-cannot-show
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

describe('CnAppRoot — opaque board shell', () => {
	it('marks a board-look shell with the library navigation', () => {
		const wrapper = mountRoot({ look: 'board' })
		expect(root(wrapper).classes()).toContain('cn-look-board')
		expect(root(wrapper).classes()).toContain('cn-app-root--opaque-shell')
	})

	it('marks a board-look shell without navigation (hideMenu)', () => {
		const wrapper = mountRoot({ look: 'board', hideMenu: true }, { menu: '<div class="custom-menu" />' })
		expect(root(wrapper).classes()).toContain('cn-app-root--opaque-shell')
	})

	it('reads the board look from the manifest as well', () => {
		const wrapper = mountRoot({ manifest: { ...manifest, look: 'board' } })
		expect(root(wrapper).classes()).toContain('cn-app-root--opaque-shell')
	})

	it('leaves the default look alone: the blur shows there', () => {
		const wrapper = mountRoot()
		expect(root(wrapper).classes()).not.toContain('cn-app-root--opaque-shell')
	})

	it('leaves a board-look shell with its own #menu alone: that navigation may be see-through', () => {
		const wrapper = mountRoot({ look: 'board' }, { menu: '<div class="custom-menu" />' })
		expect(wrapper.find('.custom-menu').exists()).toBe(true)
		expect(root(wrapper).classes()).not.toContain('cn-app-root--opaque-shell')
	})

	it('leaves the loading screen alone', () => {
		const wrapper = mountRoot({ look: 'board', isLoading: true })
		expect(root(wrapper).classes()).not.toContain('cn-app-root--opaque-shell')
	})

	it('ships the rule that drops the blur, outranking NcContent by id', () => {
		const sfc = fs.readFileSync(path.join(__dirname, '../../src/components/CnAppRoot/CnAppRoot.vue'), 'utf8')
		const rule = sfc.match(/#content-vue\.cn-app-root--opaque-shell\s*\{([^}]*)\}/)
		expect(rule).not.toBeNull()
		expect(rule[1]).toMatch(/(^|[^-])backdrop-filter:\s*none/)
		expect(rule[1]).toMatch(/-webkit-backdrop-filter:\s*none/)
	})
})
