/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnPageRenderer wiring for a detail page's `config.lookupField`
 * (nextcloud-vue#3788): the page resolves its address to a record id before
 * the detail component mounts, and hands that id to the page and to the
 * object context.
 */

const mockRecords = {}

const mockStore = {
	objects: {},
	schemas: {},
	objectTypeRegistry: {},
	registerObjectType: jest.fn(),
	fetchObject: jest.fn((type, id) => (mockRecords[id] ? Promise.resolve(mockRecords[id]) : Promise.reject(new Error('404')))),
	fetchSchema: jest.fn(() => Promise.resolve({ properties: {} })),
	fetchCollectionForOptions: jest.fn((type, params) => Promise.resolve(
		Object.values(mockRecords).filter((record) => record.slug === params.slug),
	)),
	getObject: jest.fn(() => null),
	getSchema: jest.fn(() => null),
}

jest.mock('../../src/store/index.js', () => ({
	__esModule: true,
	useObjectStore: () => mockStore,
	createObjectStore: () => () => mockStore,
}))

const { shallowMount } = require('@vue/test-utils')
const CnPageRenderer = require('../../src/components/CnPageRenderer/CnPageRenderer.vue').default

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0))

const MANIFEST = {
	pages: [
		{
			id: 'RegulationDetail',
			route: '/compliance/regulations/:slug',
			type: 'detail',
			title: 'Regulation',
			config: { register: 'learniq', schema: 'regulation', lookupField: 'slug' },
		},
		{
			id: 'CourseDetail',
			route: '/courses/:id',
			type: 'detail',
			title: 'Course',
			config: { register: 'learniq', schema: 'course' },
		},
	],
}

function mountRenderer(pageId, params) {
	return shallowMount(CnPageRenderer, {
		provide: { cnManifest: MANIFEST, cnCustomComponents: {}, cnTranslate: (k) => k },
		mocks: { $route: { name: pageId, params } },
	})
}

describe('CnPageRenderer: a detail page finds its record by config.lookupField', () => {
	beforeEach(() => {
		for (const key of Object.keys(mockRecords)) {
			delete mockRecords[key]
		}
		mockStore.fetchObject.mockClear()
		mockStore.fetchCollectionForOptions.mockClear()
	})

	it('holds the page while the lookup runs, so no record-less page mounts', () => {
		mockRecords['r-1'] = { id: 'r-1', slug: 'AVG' }
		const wrapper = mountRenderer('RegulationDetail', { slug: 'AVG' })
		expect(wrapper.vm.detailLookupPending).toBe(true)
		expect(wrapper.vm.detailLoadContext).toBeNull()
		expect(wrapper.vm.detailLookupObjectId).toBeNull()
	})

	it('shows the record whose slug property is the address value', async () => {
		mockRecords['r-1'] = { id: 'r-1', slug: 'AVG' }
		const wrapper = mountRenderer('RegulationDetail', { slug: 'AVG' })
		await flushPromises()
		expect(wrapper.vm.detailLookupPending).toBe(false)
		expect(wrapper.vm.resolvedProps.objectId).toBe('r-1')
		expect(wrapper.vm.detailLoadContext).toEqual({
			register: 'learniq',
			schema: 'regulation',
			objectId: 'r-1',
			slug: 'learniq-regulation',
		})
		expect(mockStore.fetchCollectionForOptions).toHaveBeenCalledWith('learniq-regulation', { slug: 'AVG', _limit: 2 })
	})

	it('reads a link with the record id natively, without the property lookup', async () => {
		mockRecords['r-2'] = { id: 'r-2', slug: 'WOO' }
		const wrapper = mountRenderer('RegulationDetail', { slug: 'r-2' })
		await flushPromises()
		expect(wrapper.vm.resolvedProps.objectId).toBe('r-2')
		expect(mockStore.fetchCollectionForOptions).not.toHaveBeenCalled()
	})

	it('passes the unmatched value on, so the detail page shows its not-found state', async () => {
		const wrapper = mountRenderer('RegulationDetail', { slug: 'NOPE' })
		await flushPromises()
		expect(wrapper.vm.detailLookupPending).toBe(false)
		expect(wrapper.vm.resolvedProps.objectId).toBe('NOPE')
	})

	it('leaves a detail page without lookupField as it was', async () => {
		const wrapper = mountRenderer('CourseDetail', { id: 'c-1' })
		expect(wrapper.vm.detailLookupRequest).toBeNull()
		expect(wrapper.vm.detailLookupPending).toBe(false)
		expect(wrapper.vm.resolvedProps.objectId).toBe('c-1')
		await flushPromises()
		expect(mockStore.fetchCollectionForOptions).not.toHaveBeenCalled()
	})
})
