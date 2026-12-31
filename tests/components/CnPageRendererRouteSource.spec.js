/**
 * An index page whose register and schema come from the address
 * (`@route.<param>`) asks for both when the address does not name them.
 */

import { shallowMount } from '@vue/test-utils'
import CnPageRenderer from '../../src/components/CnPageRenderer/CnPageRenderer.vue'

const objectsPage = {
	id: 'objects',
	route: '/objects/:register?/:schema?',
	type: 'index',
	title: 'Objects',
	config: { register: '@route.register', schema: '@route.schema' },
}

/**
 * Mount the renderer on the objects page with the given route params.
 *
 * @param {object} params The route params.
 * @param {object} [router] A router mock.
 * @return {object} The wrapper.
 */
function mountAt(params, router = { push: jest.fn() }) {
	return shallowMount(CnPageRenderer, {
		propsData: {},
		provide: {
			cnManifest: { pages: [objectsPage] },
			cnTranslate: (k) => k,
		},
		mocks: { $route: { name: 'objects', params }, $router: router },
	})
}

describe('CnPageRenderer — register and schema from the address', () => {
	it('shows the source picker when the address names no register or schema', () => {
		const wrapper = mountAt({})
		expect(wrapper.vm.routeSourceMissing).toBe(true)
		expect(wrapper.find('[data-testid="cn-page-source-picker"]').exists()).toBe(true)
	})

	it('shows the source picker when the address names only a register', () => {
		expect(mountAt({ register: 'zaken' }).vm.routeSourceMissing).toBe(true)
	})

	it('renders the page, not the picker, when the address names both', () => {
		const wrapper = mountAt({ register: 'zaken', schema: 'zaak' })
		expect(wrapper.vm.routeSourceMissing).toBe(false)
		expect(wrapper.find('[data-testid="cn-page-source-picker"]').exists()).toBe(false)
	})

	it('goes to the page with the picked register and schema', () => {
		const router = { push: jest.fn() }
		const wrapper = mountAt({}, router)
		wrapper.vm.pickedRegister = 'zaken'
		wrapper.vm.openPickedSource('zaak')
		expect(router.push).toHaveBeenCalledWith({ name: 'objects', params: { register: 'zaken', schema: 'zaak' } })
	})

	it('does not navigate before a register is picked', () => {
		const router = { push: jest.fn() }
		mountAt({}, router).vm.openPickedSource('zaak')
		expect(router.push).not.toHaveBeenCalled()
	})

	it('leaves a page with a fixed register and schema alone', () => {
		const wrapper = shallowMount(CnPageRenderer, {
			propsData: {},
			provide: {
				cnManifest: { pages: [{ ...objectsPage, config: { register: 'zaken', schema: 'zaak' } }] },
				cnTranslate: (k) => k,
			},
			mocks: { $route: { name: 'objects', params: {} }, $router: { push: jest.fn() } },
		})
		expect(wrapper.vm.routeSourceParams).toBe(null)
		expect(wrapper.vm.routeSourceMissing).toBe(false)
	})
})
