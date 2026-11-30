/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/settings-reads-shared-across-sections/specs/settings-reads-shared-across-sections/spec.md
 */
import { prefixUrl } from '../../src/utils/headers.js'
import { seedSettingsReads, sharedSettingsRead } from '../../src/utils/sharedSettingsRead.js'

/**
 * A request whose answer the test releases.
 *
 * @return {{ request: Function, resolve: Function, reject: Function }}
 */
function deferred() {
	let resolve
	let reject
	const promise = new Promise((res, rej) => {
		resolve = res
		reject = rej
	})
	return { request: jest.fn(() => promise), resolve, reject }
}

describe('sharedSettingsRead', () => {
	it('joins a read of the same URL that is still in flight', async () => {
		const first = deferred()
		const second = jest.fn()
		const a = sharedSettingsRead('/apps/x/api/settings', first.request)
		const b = sharedSettingsRead('/apps/x/api/settings', second)
		first.resolve({ data: { k: 1 } })
		await expect(a).resolves.toEqual({ data: { k: 1 } })
		await expect(b).resolves.toEqual({ data: { k: 1 } })
		expect(first.request).toHaveBeenCalledTimes(1)
		expect(second).not.toHaveBeenCalled()
	})

	it('keeps different URLs apart', async () => {
		const one = jest.fn(async () => 'one')
		const two = jest.fn(async () => 'two')
		await expect(Promise.all([sharedSettingsRead('/a', one), sharedSettingsRead('/b', two)])).resolves.toEqual(['one', 'two'])
		expect(one).toHaveBeenCalledTimes(1)
		expect(two).toHaveBeenCalledTimes(1)
	})

	it('sends a new request once the first one answered: no settled answer is kept', async () => {
		const request = jest.fn(async () => 'stored')
		await sharedSettingsRead('/apps/x/api/settings', request)
		await sharedSettingsRead('/apps/x/api/settings', request)
		expect(request).toHaveBeenCalledTimes(2)
	})

	it('sends a new request when asked fresh, and later readers join that one', async () => {
		const old = deferred()
		const renewed = deferred()
		const later = jest.fn()
		sharedSettingsRead('/s', old.request)
		const fresh = sharedSettingsRead('/s', renewed.request, { fresh: true })
		const joined = sharedSettingsRead('/s', later)
		renewed.resolve('new')
		old.resolve('old')
		await expect(fresh).resolves.toBe('new')
		await expect(joined).resolves.toBe('new')
		expect(renewed.request).toHaveBeenCalledTimes(1)
		expect(later).not.toHaveBeenCalled()
	})

	it('shares a failure with every joined reader and forgets it', async () => {
		const failing = deferred()
		const a = sharedSettingsRead('/f', failing.request)
		const b = sharedSettingsRead('/f', jest.fn())
		failing.reject(new Error('down'))
		await expect(a).rejects.toThrow('down')
		await expect(b).rejects.toThrow('down')
		const retry = jest.fn(async () => 'up')
		await expect(sharedSettingsRead('/f', retry)).resolves.toBe('up')
		expect(retry).toHaveBeenCalledTimes(1)
	})

	describe('seedSettingsReads', () => {
		it('answers the first read of a seeded path without a request, and every reader joining it', async () => {
			seedSettingsReads({ '/apps/seed1/api/settings': { config: { k: 'boot' } } })
			const url = prefixUrl('/apps/seed1/api/settings')
			const request = jest.fn()
			const joining = jest.fn()
			const a = sharedSettingsRead(url, request)
			const b = sharedSettingsRead(url, joining)
			await expect(a).resolves.toEqual({ data: { config: { k: 'boot' } } })
			await expect(b).resolves.toEqual({ data: { config: { k: 'boot' } } })
			expect(request).not.toHaveBeenCalled()
			expect(joining).not.toHaveBeenCalled()
		})

		it('uses a seed once: a read after it answered asks the server', async () => {
			seedSettingsReads({ '/apps/seed2/api/settings': { config: { k: 'boot' } } })
			const url = prefixUrl('/apps/seed2/api/settings')
			await sharedSettingsRead(url, jest.fn())
			const request = jest.fn(async () => ({ data: { config: { k: 'stored' } } }))
			await expect(sharedSettingsRead(url, request)).resolves.toEqual({ data: { config: { k: 'stored' } } })
			expect(request).toHaveBeenCalledTimes(1)
		})

		it('drops an unused seed on a fresh read, which asks the server, and so does the next read', async () => {
			seedSettingsReads({ '/apps/seed3/api/settings': { config: { k: 'boot' } } })
			const url = prefixUrl('/apps/seed3/api/settings')
			const request = jest.fn(async () => ({ data: { config: { k: 'saved' } } }))
			await expect(sharedSettingsRead(url, request, { fresh: true })).resolves.toEqual({ data: { config: { k: 'saved' } } })
			await sharedSettingsRead(url, request)
			expect(request).toHaveBeenCalledTimes(2)
		})

		it('ignores empty answers and anything that is not a map', async () => {
			seedSettingsReads(null)
			seedSettingsReads('nope')
			seedSettingsReads({ '/apps/seed4/api/settings': null, '/apps/seed5/api/settings': undefined, '': { x: 1 } })
			const request = jest.fn(async () => 'server')
			await expect(sharedSettingsRead(prefixUrl('/apps/seed4/api/settings'), request)).resolves.toBe('server')
			await expect(sharedSettingsRead(prefixUrl('/apps/seed5/api/settings'), request)).resolves.toBe('server')
			expect(request).toHaveBeenCalledTimes(2)
		})

		it('keeps seeded paths apart from other paths', async () => {
			seedSettingsReads({ '/apps/seed6/api/settings': { a: 1 } })
			const other = jest.fn(async () => 'other')
			await expect(sharedSettingsRead(prefixUrl('/apps/seed6/api/other'), other)).resolves.toBe('other')
			await expect(sharedSettingsRead(prefixUrl('/apps/seed6/api/settings'), jest.fn())).resolves.toEqual({ data: { a: 1 } })
		})
	})

	it('lets a choices read peek at the seed and leaves it for the read that owns the value', async () => {
		const url = prefixUrl('/apps/peek/api/settings/accounts')
		seedSettingsReads({ '/apps/peek/api/settings/accounts': { accounts: [{ id: 1 }] } })
		const network = jest.fn(async () => ({ data: 'network' }))

		await expect(sharedSettingsRead(url, network, { peek: true })).resolves.toEqual({ data: { accounts: [{ id: 1 }] } })
		await expect(sharedSettingsRead(url, network)).resolves.toEqual({ data: { accounts: [{ id: 1 }] } })
		expect(network).not.toHaveBeenCalled()

		// The owner used the seed up, so a later peek goes to the server.
		await expect(sharedSettingsRead(url, network, { peek: true })).resolves.toEqual({ data: 'network' })
		expect(network).toHaveBeenCalledTimes(1)
	})

	it('lets a choices read join the owner\'s read that is still in flight', async () => {
		const first = deferred()
		const second = jest.fn()
		const owner = sharedSettingsRead('/apps/peek/api/in-flight', first.request)
		const choices = sharedSettingsRead('/apps/peek/api/in-flight', second, { peek: true })
		first.resolve({ data: { k: 2 } })
		await expect(owner).resolves.toEqual({ data: { k: 2 } })
		await expect(choices).resolves.toEqual({ data: { k: 2 } })
		expect(second).not.toHaveBeenCalled()
	})
})
