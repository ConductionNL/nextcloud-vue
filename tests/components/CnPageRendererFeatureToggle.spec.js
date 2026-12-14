/**
 * A page whose menu entries are all gated by a feature toggle that is off
 * renders a notice instead of its body. CnAppNav hides the entry; without
 * this the route still served the page to a bookmark or a typed address.
 */

import { shallowMount } from '@vue/test-utils'
import CnPageRenderer from '../../src/components/CnPageRenderer/CnPageRenderer.vue'
import { setFeatureFlags } from '../../src/utils/featureFlags.js'

const page = (id, route) => ({ id, route, type: 'index', title: 'app.' + id, config: { schema: { name: 's1' }, columns: [] } })

const manifest = {
	version: '1.0.0',
	features: [{ key: 'reports', label: 'Reports', default: false }],
	menu: [
		{ id: 'reports', label: 'app.reports', route: 'reports', visibleIf: { feature: 'reports' } },
		{ id: 'tools', label: 'app.tools', visibleIf: { feature: 'reports' }, children: [{ id: 'nested', label: 'app.nested', route: 'nested' }] },
		{ id: 'shared-a', label: 'app.shared', route: 'shared', visibleIf: { feature: 'reports' } },
		{ id: 'shared-b', label: 'app.shared', route: 'shared' },
		{ id: 'home', label: 'app.home', route: 'home' },
	],
	pages: [page('reports', '/reports'), page('nested', '/nested'), page('shared', '/shared'), page('home', '/'), page('orphan', '/orphan')],
}

/**
 * Mount the renderer on a route.
 *
 * @param {string} routeName The route name, matched against page.id.
 * @return {object} The wrapper.
 */
function mountOn(routeName) {
	return shallowMount(CnPageRenderer, {
		provide: { cnManifest: manifest },
		mocks: { $route: { name: routeName, params: {} } },
	})
}

describe('CnPageRenderer page behind a feature toggle', () => {
	let warnSpy

	beforeEach(() => {
		warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		setFeatureFlags({ declarations: manifest.features, values: { reports: false } })
	})

	afterEach(() => {
		warnSpy.mockRestore()
		setFeatureFlags({})
	})

	it('shows the disabled notice when the only menu entry is switched off', () => {
		const wrapper = mountOn('reports')

		expect(wrapper.vm.disabledPageFeature).toBe('reports')
		expect(wrapper.find('[data-testid="cn-page-feature-disabled"]').exists()).toBe(true)
	})

	it('follows a parent entry that is switched off', () => {
		expect(mountOn('nested').vm.disabledPageFeature).toBe('reports')
	})

	it('renders the page when the feature is on', () => {
		setFeatureFlags({ declarations: manifest.features, values: { reports: true } })
		const wrapper = mountOn('reports')

		expect(wrapper.vm.disabledPageFeature).toBeNull()
		expect(wrapper.find('[data-testid="cn-page-feature-disabled"]').exists()).toBe(false)
	})

	it('renders a page that an ungated entry also reaches', () => {
		expect(mountOn('shared').vm.disabledPageFeature).toBeNull()
	})

	it('renders pages without a gated entry or without any menu entry', () => {
		expect(mountOn('home').vm.disabledPageFeature).toBeNull()
		expect(mountOn('orphan').vm.disabledPageFeature).toBeNull()
	})
})
