/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * With live updates on, a record read keeps the `_extend[]` values its caller
 * asks for, and shares an in-flight read only with callers asking the same.
 *
 * @spec openspec/changes/detail-page-record-read-once/specs/detail-page-record-read/spec.md#requirement-the-live-updates-read-keeps-the-callers-read-options
 */
import { createPinia, setActivePinia } from 'pinia'
import { resetLiveUpdates } from '../../../src/store/liveUpdates/transport.js'
import { liveUpdatesPlugin } from '../../../src/store/plugins/liveUpdates.js'
import { createObjectStore } from '../../../src/store/useObjectStore.js'

const mockListenFn = jest.fn(() => true)
jest.mock('@nextcloud/notify_push', () => ({
	__esModule: true,
	listen: (...args) => mockListenFn(...args),
}))

jest.mock('@vueuse/core', () => ({
	__esModule: true,
	tryOnScopeDispose: jest.fn(),
}))

function okJson(data) {
	return { ok: true, json: () => Promise.resolve(data) }
}

describe('liveUpdates fetchObject read options', () => {
	let store

	beforeEach(async () => {
		setActivePinia(createPinia())
		resetLiveUpdates()
		store = createObjectStore('live-read-options', { plugins: [liveUpdatesPlugin()] })()
		store.registerObjectType('case', 'schema-uuid', 'register-uuid', { registerSlug: 'dossiq', schemaSlug: 'case' })
		await store.subscribe('case', 'c-1')
	})

	afterEach(() => {
		resetLiveUpdates()
		delete global.fetch
	})

	it('sends the _extend[] values the caller asks for', async () => {
		global.fetch = jest.fn(() => Promise.resolve(okJson({ id: 'c-1', '@self': { can: { update: true } } })))
		await store.fetchObject('case', 'c-1', { extend: ['@self.can'] })
		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(decodeURIComponent(global.fetch.mock.calls[0][0])).toContain('_extend[]=@self.can')
	})

	it('does not share a plain read with a read asking for _extend[]', async () => {
		const pending = []
		global.fetch = jest.fn(() => new Promise((resolve) => {
			pending.push(resolve)
		}))
		const reads = Promise.all([
			store.fetchObject('case', 'c-1'),
			store.fetchObject('case', 'c-1', { extend: ['@self.can'] }),
			store.fetchObject('case', 'c-1', { extend: ['@self.can'] }),
		])
		await Promise.resolve()
		expect(global.fetch).toHaveBeenCalledTimes(2)
		const urls = global.fetch.mock.calls.map((call) => decodeURIComponent(call[0]))
		expect(urls.filter((url) => url.includes('_extend[]=@self.can'))).toHaveLength(1)
		pending.forEach((resolve) => resolve(okJson({ id: 'c-1' })))
		await reads
	})
})
