/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The page renderer's read of a detail record is handed once to the detail
 * page's first read: same store, type, id and `_extend[]` values, within the
 * time window. Everything else reads afresh.
 *
 * @spec openspec/changes/detail-page-record-read-once/specs/detail-page-record-read/spec.md#requirement-the-detail-page-takes-the-renderers-read-of-its-record
 */
import { DETAIL_WARM_READ_MS, readDetailRecord, rememberDetailRead, takeDetailRead } from '../../src/utils/detailWarmRead.js'

describe('detailWarmRead', () => {
	afterEach(() => {
		jest.restoreAllMocks()
	})

	it('hands the read to the first matching take, once', () => {
		const store = {}
		const read = Promise.resolve({ id: 'c-1' })
		rememberDetailRead(store, 'dossiq-case', 'c-1', ['@self.can'], read)
		expect(takeDetailRead(store, 'dossiq-case', 'c-1', ['@self.can'])).toBe(read)
		expect(takeDetailRead(store, 'dossiq-case', 'c-1', ['@self.can'])).toBeNull()
	})

	it('compares the extend values as a set', () => {
		const store = {}
		const read = Promise.resolve({})
		rememberDetailRead(store, 't', 'c-1', ['@self.can', 'calculations'], read)
		expect(takeDetailRead(store, 't', 'c-1', ['calculations', '@self.can'])).toBe(read)
	})

	it('reads afresh for other extend values, another id, type or store', () => {
		const store = {}
		rememberDetailRead(store, 't', 'c-1', ['@self.can'], Promise.resolve({}))
		expect(takeDetailRead({}, 't', 'c-1', ['@self.can'])).toBeNull()
		expect(takeDetailRead(store, 'u', 'c-1', ['@self.can'])).toBeNull()
		expect(takeDetailRead(store, 't', 'c-2', ['@self.can'])).toBeNull()
		expect(takeDetailRead(store, 't', 'c-1', [])).toBeNull()
		// The mismatched take used the entry up: nothing is left to take.
		expect(takeDetailRead(store, 't', 'c-1', ['@self.can'])).toBeNull()
	})

	it('reads afresh once the read is older than the window', () => {
		const store = {}
		const now = jest.spyOn(Date, 'now').mockReturnValue(1000)
		rememberDetailRead(store, 't', 'c-1', [], Promise.resolve({}))
		now.mockReturnValue(1000 + DETAIL_WARM_READ_MS + 1)
		expect(takeDetailRead(store, 't', 'c-1', [])).toBeNull()
	})

	it('ignores a read without a store, type or id', () => {
		rememberDetailRead(null, 't', 'c-1', [], Promise.resolve({}))
		const store = {}
		rememberDetailRead(store, 't', '', [], Promise.resolve({}))
		expect(takeDetailRead(store, 't', '', [])).toBeNull()
		expect(takeDetailRead(null, 't', 'c-1', [])).toBeNull()
	})

	it('matches two type slugs registered for the same register and schema', () => {
		const store = { objectTypeRegistry: { 'dossiq-case': { register: 'dossiq', schema: 'case' }, case: { register: 'dossiq', schema: 'case' } } }
		const read = Promise.resolve({})
		rememberDetailRead(store, 'dossiq-case', 'c-1', ['@self.can'], read)
		expect(takeDetailRead(store, 'case', 'c-1', ['@self.can'])).toBe(read)
	})

	describe('readDetailRecord', () => {
		function storeWith() {
			return {
				objectTypeRegistry: { 'dossiq-case': { register: 'dossiq', schema: 'case' }, case: { register: 'dossiq', schema: 'case' } },
				objects: { 'dossiq-case': {}, case: {} },
				fetchObject: jest.fn(() => Promise.resolve({ id: 'c-1', fresh: true })),
			}
		}

		it('takes the renderer read and writes it into the page type slot', async () => {
			const store = storeWith()
			const record = { id: 'c-1' }
			rememberDetailRead(store, 'dossiq-case', 'c-1', ['@self.can'], Promise.resolve(record))
			expect(await readDetailRecord(store, 'case', 'c-1', ['@self.can'])).toBe(record)
			expect(store.fetchObject).not.toHaveBeenCalled()
			expect(store.objects.case['c-1']).toBe(record)
		})

		it('reads itself when there is nothing to take, and on the next read', async () => {
			const store = storeWith()
			rememberDetailRead(store, 'dossiq-case', 'c-1', [], Promise.resolve({ id: 'c-1' }))
			await readDetailRecord(store, 'case', 'c-1', [])
			await readDetailRecord(store, 'case', 'c-1', [])
			expect(store.fetchObject).toHaveBeenCalledTimes(1)
			expect(store.fetchObject).toHaveBeenCalledWith('case', 'c-1', { extend: [] })
		})

		it('reads again when the taken read brought nothing, so the page records its own error', async () => {
			const store = storeWith()
			rememberDetailRead(store, 'dossiq-case', 'c-1', [], Promise.resolve(null))
			expect(await readDetailRecord(store, 'case', 'c-1', [])).toEqual({ id: 'c-1', fresh: true })
			expect(store.fetchObject).toHaveBeenCalledTimes(1)
		})

		it('reads again when the taken read failed', async () => {
			const store = storeWith()
			rememberDetailRead(store, 'dossiq-case', 'c-1', [], Promise.reject(new Error('down')))
			await readDetailRecord(store, 'case', 'c-1', [])
			expect(store.fetchObject).toHaveBeenCalledTimes(1)
		})
	})
})
