/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Tests for CnDetailPage item-10 fix (ADR-062): the create archetype — a
 * schema-bound `type:"detail"` page whose route carries NO :id renders an
 * empty create form instead of a blank page, prefilled from the route query,
 * and saving POSTs the object then navigates.
 */
import { mount } from '@vue/test-utils'
import CnDetailPage from '../../src/components/CnDetailPage/CnDetailPage.vue'

const mockPost = jest.fn(async () => ({ status: 200, data: { '@self': { id: 'new-1' } } }))
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: () => Promise.resolve({ status: 200, data: {} }), post: (...a) => mockPost(...a) } }))

const SCHEMA = { title: 'Task', properties: { title: { type: 'string' }, caseId: { type: 'string' } } }

function makeStore() {
	return {
		objects: {},
		schemas: { 'proc-task': SCHEMA },
		objectTypeRegistry: { 'proc-task': {} },
		registerObjectType: jest.fn(),
		fetchObject: jest.fn(async () => null),
		fetchSchema: jest.fn(async () => null),
	}
}

function mountCreate(propsData = {}, route = { query: {} }) {
	return mount(CnDetailPage, {
		propsData: { title: 'New task', register: 'proc', schema: 'task', objectStore: makeStore(), ...propsData },
		mocks: { $route: route, $router: { push: jest.fn(() => Promise.resolve()), back: jest.fn() } },
		stubs: { CnFormDialog: { name: 'CnFormDialog', template: '<div class="stub-create-form" />' } },
	})
}

describe('CnDetailPage — create archetype', () => {
	it('is in create mode and renders the create form (not a blank page)', () => {
		const w = mountCreate()
		expect(w.vm.isCreateMode).toBe(true)
		expect(w.find('.stub-create-form').exists()).toBe(true)
	})

	it('prefills the form from route query params that match schema properties', () => {
		const w = mountCreate({}, { query: { caseId: 'c-9', bogus: 'x' } })
		expect(w.vm.createPrefill).toEqual({ caseId: 'c-9' })
	})

	it('POSTs the object and navigates to createRoute on save', async () => {
		const push = jest.fn(() => Promise.resolve())
		const w = mount(CnDetailPage, {
			propsData: { title: 'New task', register: 'proc', schema: 'task', createRoute: 'task-detail', objectStore: makeStore() },
			mocks: { $route: { query: {} }, $router: { push, back: jest.fn() } },
			// The double belongs ON the stub, not poked into `$refs` afterwards.
			// Vue 3 re-registers template refs on every patch, and
			// `onCreateFormConfirm` mutates state (and so re-renders) before it
			// calls `setResult` — which put the real stub instance, with no such
			// method, back into `$refs` mid-flight.
			stubs: { CnFormDialog: { name: 'CnFormDialog', template: '<div />', methods: { setResult() {} } } },
		})
		await w.vm.onCreateFormConfirm({ title: 'Do it' })
		expect(mockPost).toHaveBeenCalled()
		expect(w.emitted('created')).toBeTruthy()
		expect(push).toHaveBeenCalledWith({ name: 'task-detail', params: { id: 'new-1' } })
	})

	it('is NOT in create mode when an objectId is present', () => {
		const w = mount(CnDetailPage, {
			propsData: { title: 'Task', register: 'proc', schema: 'task', objectId: 'id-1', objectStore: makeStore() },
			mocks: { $route: { query: {} }, $router: { push: jest.fn(), back: jest.fn() } },
			stubs: { CnFormDialog: true },
		})
		expect(w.vm.isCreateMode).toBe(false)
	})
})

describe('CnDetailPage — createForm config (auto | never | always)', () => {
	/**
	 * Mount with a default slot supplied as a SCOPED slot — the shape
	 * CnPageRenderer produces for a manifest/registry slot override
	 * (`<template #default>` compiles to a $scopedSlots function since Vue 2.6).
	 *
	 * @param {object} propsData - Extra props.
	 * @return {object} The mounted wrapper.
	 */
	function mountWithScopedBody(propsData = {}) {
		// register/schema must match makeStore()'s `proc-task` entry so
		// `currentSchema` resolves — the create form only renders with a schema.
		return mount(CnDetailPage, {
			propsData: { title: 'Schemas', register: 'proc', schema: 'task', objectStore: makeStore(), ...propsData },
			mocks: { $route: { query: {} }, $router: { push: jest.fn(), back: jest.fn() } },
			scopedSlots: { default: '<div class="page-body">designer</div>' },
			stubs: { CnFormDialog: { name: 'CnFormDialog', template: '<div class="stub-create-form" />' } },
		})
	}

	it('detects a SCOPED default slot as body content, so the create form does not overlay it', () => {
		const w = mountWithScopedBody()
		expect(w.vm.hasDefaultSlotContent).toBe(true)
		expect(w.vm.isCreateMode).toBe(false)
		expect(w.find('.stub-create-form').exists()).toBe(false)
	})

	it("'never' suppresses the create form even on a bare schema-bound page", () => {
		const w = mountCreate({ createForm: 'never' })
		expect(w.vm.isCreateMode).toBe(false)
		expect(w.find('.stub-create-form').exists()).toBe(false)
	})

	it("'always' renders the create form even when the page supplies its own body", () => {
		const w = mountWithScopedBody({ createForm: 'always' })
		expect(w.vm.hasDefaultSlotContent).toBe(true)
		expect(w.vm.isCreateMode).toBe(true)
		expect(w.find('.stub-create-form').exists()).toBe(true)
	})

	it("'always' still does not create when the page is showing an existing object", () => {
		const w = mountCreate({ createForm: 'always', objectId: 'id-1' })
		expect(w.vm.isCreateMode).toBe(false)
	})

	it("defaults to 'auto' — unchanged behaviour for existing consumers", () => {
		const w = mountCreate()
		expect(w.vm.createForm).toBe('auto')
		expect(w.vm.isCreateMode).toBe(true)
	})
})

describe('CnDetailPage — route id "new"', () => {
	it('is in create mode and does not fetch a record called new', () => {
		const store = makeStore()
		const w = mount(CnDetailPage, {
			propsData: { title: 'New task', register: 'proc', schema: 'task', objectId: 'new', objectStore: store },
			mocks: { $route: { query: {} }, $router: { push: jest.fn(() => Promise.resolve()), back: jest.fn() } },
			stubs: { CnFormDialog: { name: 'CnFormDialog', template: '<div class="stub-create-form" />' } },
		})
		expect(w.vm.isCreateMode).toBe(true)
		expect(w.find('.stub-create-form').exists()).toBe(true)
		expect(store.fetchObject).not.toHaveBeenCalled()
	})

	it('still treats a real id as edit mode', () => {
		const w = mount(CnDetailPage, {
			propsData: { title: 'Task', register: 'proc', schema: 'task', objectId: 'abc', objectStore: makeStore() },
			mocks: { $route: { query: {} }, $router: { push: jest.fn(() => Promise.resolve()), back: jest.fn() } },
			stubs: { CnFormDialog: true },
		})
		expect(w.vm.isCreateMode).toBe(false)
	})
})
