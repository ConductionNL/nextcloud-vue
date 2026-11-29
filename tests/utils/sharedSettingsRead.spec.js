/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/settings-reads-shared-across-sections/specs/settings-reads-shared-across-sections/spec.md
 */
import { sharedSettingsRead } from '../../src/utils/sharedSettingsRead.js'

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
})
