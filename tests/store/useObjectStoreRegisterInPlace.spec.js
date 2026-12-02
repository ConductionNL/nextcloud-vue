// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/**
 * `registerObjectType` adds the type's keys to the store's maps in place: the
 * state and what reads it are the same as before, without copying every map
 * once per registered type (quadratic for an app that registers ~70 at boot).
 *
 * @spec openspec/changes/object-types-register-in-place/specs/object-store/spec.md#requirement-registering-an-object-type-adds-its-keys-in-place
 */

import { createPinia, setActivePinia } from 'pinia'
import { computed, nextTick, watch } from 'vue'
import { createObjectStore } from '../../src/store/useObjectStore.js'

const MAPS = ['objectTypeRegistry', 'collections', 'objects', 'loading', 'errors', 'pagination', 'searchTerms', 'schemas', 'registers', 'facets', 'lenses']

describe('useObjectStore registerObjectType', () => {
	let store

	beforeEach(() => {
		setActivePinia(createPinia())
		store = createObjectStore('register-in-place')()
	})

	it('starts each registered type with the same empty state as before', () => {
		store.registerObjectType('case', '28', '5', { registerSlug: 'zaken', schemaSlug: 'case', collectionUrl: '/x' })
		expect(store.objectTypeRegistry.case).toEqual({ schema: '28', register: '5', registerSlug: 'zaken', schemaSlug: 'case', collectionUrl: '/x' })
		expect(store.collections.case).toEqual([])
		expect(store.objects.case).toEqual({})
		expect(store.loading.case).toBe(false)
		expect(store.errors.case).toBeNull()
		expect(store.pagination.case).toEqual({ total: 0, page: 1, pages: 1, limit: 20 })
		expect(store.searchTerms.case).toBe('')
		expect(store.schemas.case).toBeNull()
		expect(store.registers.case).toBeNull()
		expect(store.facets.case).toEqual({})
		expect(store.lenses.case).toEqual({})
	})

	it('adds keys to the maps it has instead of copying them per type', () => {
		store.registerObjectType('a', '1', '9')
		const before = Object.fromEntries(MAPS.map((name) => [name, store[name]]))
		for (let i = 0; i < 70; i++) {
			store.registerObjectType('t' + i, String(i), '9')
		}
		MAPS.forEach((name) => {
			expect(store[name]).toBe(before[name])
			expect(Object.keys(store[name])).toHaveLength(71)
		})
	})

	it('keeps whatever reads the registry up to date', async () => {
		const types = computed(() => Object.keys(store.objectTypeRegistry))
		const seen = []
		watch(() => store.collections.b, (value) => seen.push(value))
		store.registerObjectType('a', '1', '9')
		expect(types.value).toEqual(['a'])
		store.registerObjectType('b', '2', '9')
		await nextTick()
		expect(types.value).toEqual(['a', 'b'])
		expect(seen).toEqual([[]])
	})

	it('re-registering a type starts its state again', () => {
		store.registerObjectType('a', '1', '9')
		store.collections.a = [{ id: 1 }]
		store.registerObjectType('a', '2', '9')
		expect(store.collections.a).toEqual([])
		expect(store.objectTypeRegistry.a.schema).toBe('2')
	})
})
