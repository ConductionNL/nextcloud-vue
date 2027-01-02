/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An index page's `collectionUrl` takes values from the route (`:name`,
 * `{name}`, `@route.name`): the list follows the address, a change of address
 * remounts the page, and a route without the parameter reads nothing.
 *
 * @spec openspec/changes/index-collection-url-route-tokens/specs/index-page/spec.md
 */
import { shallowMount } from '@vue/test-utils'
import CnPageRenderer from '../../src/components/CnPageRenderer/CnPageRenderer.vue'
import { hasRouteUrlTokens, resolveRouteUrlTokens } from '../../src/utils/resolveRouteUrlTokens.js'

function page(collectionUrl) {
	return {
		id: 'publications',
		route: '/publications/:catalogSlug?',
		type: 'index',
		title: 'Publications',
		config: { register: 'publication', schema: 'publication', collectionUrl },
	}
}

/**
 * Mount the renderer on the page at an address.
 *
 * @param {string} collectionUrl The page's collectionUrl.
 * @param {object} params The route params.
 * @return {object} The wrapper.
 */
function mountAt(collectionUrl, params) {
	return shallowMount(CnPageRenderer, {
		propsData: {},
		provide: { cnManifest: { pages: [page(collectionUrl)] }, cnTranslate: (k) => k },
		mocks: { $route: { name: 'publications', params }, $router: { push: jest.fn() } },
	})
}

describe('resolveRouteUrlTokens', () => {
	const params = { catalogSlug: 'zuiddrecht' }

	it('fills the three token forms', () => {
		expect(resolveRouteUrlTokens('/apps/oc/api/:catalogSlug', params)).toBe('/apps/oc/api/zuiddrecht')
		expect(resolveRouteUrlTokens('/apps/oc/api/{catalogSlug}/items', params)).toBe('/apps/oc/api/zuiddrecht/items')
		expect(resolveRouteUrlTokens('/apps/oc/api/@route.catalogSlug', params)).toBe('/apps/oc/api/zuiddrecht')
	})

	it('encodes the value and leaves a URL without tokens alone', () => {
		expect(resolveRouteUrlTokens('/api/:catalogSlug', { catalogSlug: 'a b' })).toBe('/api/a%20b')
		expect(resolveRouteUrlTokens('/api/plain', params)).toBe('/api/plain')
		expect(hasRouteUrlTokens('/api/plain')).toBe(false)
		expect(hasRouteUrlTokens('https://host:8080/api')).toBe(false)
	})

	it('answers null when a token has no value', () => {
		expect(resolveRouteUrlTokens('/api/:catalogSlug', {})).toBe(null)
	})
})

describe('CnPageRenderer collectionUrl route tokens', () => {
	it('reads the list from the URL the address names', () => {
		const w = mountAt('/apps/opencatalogi/api/:catalogSlug', { catalogSlug: 'zuiddrecht' })
		expect(w.vm.resolvedProps.collectionUrl).toBe('/apps/opencatalogi/api/zuiddrecht')
	})

	it('remounts the page when the parameter changes, so the list starts at page 1', () => {
		const a = mountAt('/apps/opencatalogi/api/:catalogSlug', { catalogSlug: 'zuiddrecht' })
		const b = mountAt('/apps/opencatalogi/api/:catalogSlug', { catalogSlug: 'noord' })
		expect(a.vm.pageRenderKey).not.toBe(b.vm.pageRenderKey)
	})

	it('fetches nothing without the parameter: no URL with a placeholder, an empty list', () => {
		const w = mountAt('/apps/opencatalogi/api/:catalogSlug', {})
		expect(w.vm.resolvedProps.collectionUrl).toBe('')
		expect(w.vm.resolvedProps.objects).toEqual([])
	})

	it('leaves a collectionUrl without tokens as written', () => {
		const w = mountAt('/apps/x/api/search', {})
		expect(w.vm.resolvedProps.collectionUrl).toBe('/apps/x/api/search')
	})
})
