/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A detail page with `config.lookupField` finds its record by the native
 * read first and by that property second (nextcloud-vue#3788).
 */
import { recordIdOf, resolveDetailRecord } from '@/components/CnPageRenderer/detailLookup.js'

/**
 * An object store double.
 *
 * @param {object|null} nativeRecord What `fetchObject` answers.
 * @param {Array<object>} rows What the collection answers.
 * @return {object} The store.
 */
function storeWith(nativeRecord, rows = []) {
	return {
		fetchObject: jest.fn(() => (nativeRecord ? Promise.resolve(nativeRecord) : Promise.reject(new Error('404')))),
		fetchCollectionForOptions: jest.fn(() => Promise.resolve(rows)),
	}
}

describe('resolveDetailRecord', () => {
	it('takes the record the native read finds (id, uuid, @self.slug) and asks no collection', async () => {
		const store = storeWith({ id: 'u-1', slug: 'AVG' })
		const found = await resolveDetailRecord({ store, slug: 'compliance-regulation', value: 'u-1', lookupField: 'slug' })

		expect(found).toEqual({ id: 'u-1', record: { id: 'u-1', slug: 'AVG' } })
		expect(store.fetchCollectionForOptions).not.toHaveBeenCalled()
	})

	it('finds the record whose lookupField property holds the value when the native read finds none', async () => {
		const store = storeWith(null, [{ id: 'u-7', slug: 'AVG' }])
		const found = await resolveDetailRecord({ store, slug: 'compliance-regulation', value: 'AVG', lookupField: 'slug' })

		expect(store.fetchCollectionForOptions).toHaveBeenCalledWith('compliance-regulation', { slug: 'AVG', _limit: 2 })
		expect(found).toEqual({ id: 'u-7', record: { id: 'u-7', slug: 'AVG' } })
	})

	it('finds nothing when no record matches, two records match, or the match is only partial', async () => {
		expect(await resolveDetailRecord({ store: storeWith(null, []), slug: 's', value: 'AVG', lookupField: 'slug' })).toBeNull()
		expect(await resolveDetailRecord({
			store: storeWith(null, [{ id: 'a', slug: 'AVG' }, { id: 'b', slug: 'AVG' }]),
			slug: 's',
			value: 'AVG',
			lookupField: 'slug',
		})).toBeNull()
		expect(await resolveDetailRecord({ store: storeWith(null, [{ id: 'a', slug: 'AVG-2' }]), slug: 's', value: 'AVG', lookupField: 'slug' })).toBeNull()
	})

	it('without lookupField behaves as before: only the native read', async () => {
		const store = storeWith(null, [{ id: 'u-7', slug: 'AVG' }])
		expect(await resolveDetailRecord({ store, slug: 's', value: 'AVG' })).toBeNull()
		expect(store.fetchCollectionForOptions).not.toHaveBeenCalled()
	})

	it('treats a failed collection read as no record', async () => {
		const store = storeWith(null)
		store.fetchCollectionForOptions.mockRejectedValue(new Error('500'))
		expect(await resolveDetailRecord({ store, slug: 's', value: 'AVG', lookupField: 'slug' })).toBeNull()
	})
})

describe('recordIdOf', () => {
	it('reads id, then @self.id, then uuid', () => {
		expect(recordIdOf({ id: 3 })).toBe('3')
		expect(recordIdOf({ '@self': { id: 'x' } })).toBe('x')
		expect(recordIdOf({ uuid: 'u' })).toBe('u')
		expect(recordIdOf(null)).toBe('')
	})
})
