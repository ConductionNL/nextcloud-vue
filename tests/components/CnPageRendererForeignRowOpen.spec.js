/**
 * A `collectionUrl` index page lists rows of several register/schema pairs.
 * A row of another pair opens that pair's detail page, not the page's own (#1420).
 */
import { shallowMount } from '@vue/test-utils'

const CnPageRenderer = require('../../src/components/CnPageRenderer/CnPageRenderer.vue').default

const manifest = {
	$schema: 'https://conduction.nl/schemas/app-manifest-v2.schema.json',
	version: '1.0.0',
	pages: [
		{ id: 'Items', route: '/items', type: 'index', title: 'Items', config: { register: 'cat', schema: 'publication', collectionUrl: '/api/items' } },
		{ id: 'ItemsRouted', route: '/items-routed', type: 'index', title: 'Items', config: { register: 'cat', schema: 'publication', collectionUrl: '/api/items', rowRoute: 'PublicationDetail' } },
		{ id: 'Plain', route: '/plain', type: 'index', title: 'Plain', config: { register: 'cat', schema: 'publication' } },
		{ id: 'PublicationDetail', route: '/publications/:id', type: 'detail', title: 'Publication', config: { register: 'cat', schema: 'publication' } },
		{ id: 'DocumentDetail', route: '/documents/:id', type: 'detail', title: 'Document', config: { register: 'cat', schema: 'document' } },
	],
}

const stub = { name: 'StubPage', render: (h) => h('div') }

function mountAt(pageId) {
	const push = jest.fn(() => Promise.resolve())
	const wrapper = shallowMount(CnPageRenderer, {
		propsData: { manifest, pageTypes: { index: stub, detail: stub } },
		mocks: { $route: { name: pageId, params: {}, query: {} }, $router: { push } },
	})
	return { wrapper, push }
}

describe('CnPageRenderer: a collectionUrl row of another pair (#1420)', () => {
	it('opens the detail page of the row\'s own pair', () => {
		const { wrapper, push } = mountAt('Items')
		wrapper.vm.onRowOpen({ id: 'd-1', '@self': { register: 'cat', schema: 'document' } })
		expect(push).toHaveBeenCalledWith(expect.objectContaining({ name: 'DocumentDetail', params: { id: 'd-1' } }))
	})

	it('reads an object-valued @self pair by slug', () => {
		const { wrapper, push } = mountAt('Items')
		wrapper.vm.onRowOpen({ id: 'd-2', '@self': { register: { id: 4, slug: 'cat' }, schema: { id: 9, slug: 'document' } } })
		expect(push).toHaveBeenCalledWith(expect.objectContaining({ name: 'DocumentDetail', params: { id: 'd-2' } }))
	})

	it('keeps the page\'s own detail page for its own rows', () => {
		const { wrapper, push } = mountAt('Items')
		wrapper.vm.onRowOpen({ id: 'p-1', '@self': { register: 'cat', schema: 'publication' } })
		expect(push).toHaveBeenCalledWith(expect.objectContaining({ name: 'PublicationDetail', params: { id: 'p-1' } }))
	})

	it('keeps the page\'s target when the row\'s pair has no detail page (ids the manifest does not name)', () => {
		const { wrapper, push } = mountAt('Items')
		wrapper.vm.onRowOpen({ id: 'p-2', '@self': { register: '4', schema: '7' } })
		expect(push).toHaveBeenCalledWith(expect.objectContaining({ name: 'PublicationDetail', params: { id: 'p-2' } }))
	})

	it('beats rowRoute for a row of another pair, and leaves rowRoute for its own rows', () => {
		const { wrapper, push } = mountAt('ItemsRouted')
		wrapper.vm.onRowOpen({ id: 'd-3', '@self': { register: 'cat', schema: 'document' } })
		expect(push).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'DocumentDetail' }))
		wrapper.vm.onRowOpen({ id: 'p-3', '@self': { register: 'cat', schema: 'publication' } })
		expect(push).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'PublicationDetail' }))
	})

	it('changes nothing without a collectionUrl', () => {
		const { wrapper, push } = mountAt('Plain')
		wrapper.vm.onRowOpen({ id: 'd-4', '@self': { register: 'cat', schema: 'document' } })
		expect(push).toHaveBeenCalledWith(expect.objectContaining({ name: 'PublicationDetail', params: { id: 'd-4' } }))
	})
})
