/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A named source's tab counts wait for the list's first page (capped), so the
 * rows are not read beside one count request per tab (dossiq Tasks: six).
 *
 * @spec openspec/specs/index-list-board-look/spec.md#requirement-a-named-source-counts-its-quick-filters
 */
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(() => Promise.resolve({ data: { results: [], total: 0 } })) },
}))

import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

function deferred() {
	let resolve
	let reject
	const promise = new Promise((res, rej) => {
		resolve = res
		reject = rej
	})
	return { promise, resolve, reject }
}

function host(count, namedFirstLoad) {
	return {
		namedSource: { count },
		namedFirstLoad,
		sourceConfig: { scope: 'all' },
		countEntries: [{ key: 'tab:0', filter: {} }, { key: 'tab:1', filter: { overdue: true } }],
		countRequestKey: 'k',
		$route: { params: {} },
		selfFetchTokenCtx: () => ({}),
		tabCounts: null,
		savedViewCounts: null,
		countKeyCarried: null,
		countAnswersCurrentKey: CnIndexPage.methods.countAnswersCurrentKey,
	}
}

const flush = () => new Promise((resolve) => jest.requireActual('timers').setImmediate(resolve))

describe('CnIndexPage: a named source counts its tabs after its first page', () => {
	afterEach(() => {
		jest.useRealTimers()
	})

	it('asks no count until the first page has settled, then counts every tab', async () => {
		const first = deferred()
		const count = jest.fn((config) => Promise.resolve(config.overdue ? 2 : 9))
		const self = host(count, first.promise)
		const done = CnIndexPage.methods.loadNamedSourceCounts.call(self, 'k')
		await flush()
		expect(count).not.toHaveBeenCalled()
		first.resolve()
		await done
		expect(count).toHaveBeenCalledTimes(2)
		expect(self.tabCounts).toEqual({ 0: 9, 1: 2 })
	})

	it('counts after a first page that failed', async () => {
		const first = deferred()
		const count = jest.fn(() => Promise.resolve(4))
		const self = host(count, first.promise)
		const done = CnIndexPage.methods.loadNamedSourceCounts.call(self, 'k')
		first.reject(new Error('down'))
		await done
		expect(self.tabCounts).toEqual({ 0: 4, 1: 4 })
	})

	it('counts after the cap when the first page does not settle', async () => {
		jest.useFakeTimers()
		const count = jest.fn(() => Promise.resolve(1))
		const self = host(count, new Promise(() => {}))
		const done = CnIndexPage.methods.loadNamedSourceCounts.call(self, 'k')
		await Promise.resolve()
		jest.advanceTimersByTime(1499)
		await Promise.resolve()
		expect(count).not.toHaveBeenCalled()
		jest.advanceTimersByTime(1)
		await done
		expect(count).toHaveBeenCalledTimes(2)
	})

	it('asks nothing when the count key moved on while it waited', async () => {
		const first = deferred()
		const count = jest.fn(() => Promise.resolve(3))
		const self = host(count, first.promise)
		const done = CnIndexPage.methods.loadNamedSourceCounts.call(self, 'k')
		self.countRequestKey = 'k2'
		first.resolve()
		await done
		expect(count).not.toHaveBeenCalled()
		expect(self.tabCounts).toBeNull()
	})

	it('keeps the counts when only the first page\'s total moved the key', async () => {
		const first = deferred()
		const count = jest.fn(() => Promise.resolve(6))
		const self = host(count, first.promise)
		const done = CnIndexPage.methods.loadNamedSourceCounts.call(self, 'k')
		// The first page's total arrives: the countRequestKey watcher carries the old key.
		self.countRequestKey = 'k-with-total'
		self.countKeyCarried = { from: 'k', to: 'k-with-total' }
		first.resolve()
		await done
		expect(count).toHaveBeenCalledTimes(2)
		expect(self.tabCounts).toEqual({ 0: 6, 1: 6 })
	})

	it('counts at once on a page without a first-load promise', async () => {
		const count = jest.fn(() => Promise.resolve(5))
		const self = host(count, undefined)
		await CnIndexPage.methods.loadNamedSourceCounts.call(self, 'k')
		expect(self.tabCounts).toEqual({ 0: 5, 1: 5 })
	})
})

describe('useNamedSource: namedFirstLoad', () => {
	const { mount } = require('@vue/test-utils')
	const { ref } = require('vue')
	const axios = require('@nextcloud/axios').default
	const { useNamedSource } = require('../../src/components/CnIndexPage/useNamedSource.js')

	function mountSource() {
		let named
		mount({
			template: '<div />',
			setup() {
				named = useNamedSource({ entitySource: 'endpoint', objects: [], quickFilters: null, sourceConfig: { url: '/apps/x/api/log' } }, { activeQuickFilterIndex: ref(null) })
				return { named }
			},
		})
		return named
	}

	it('settles once the mount\'s load has answered', async () => {
		const answer = deferred()
		axios.get.mockImplementationOnce(() => answer.promise)
		const named = mountSource()
		let settled = false
		named.namedFirstLoad.then(() => {
			settled = true
		})
		await flush()
		expect(settled).toBe(false)
		answer.resolve({ data: { results: [] } })
		await flush()
		expect(settled).toBe(true)
	})

	it('settles, not rejects, when the mount\'s load fails', async () => {
		axios.get.mockImplementationOnce(() => Promise.reject(Object.assign(new Error('boom'), { response: { status: 500 } })))
		const error = jest.spyOn(console, 'error').mockImplementation(() => {})
		const named = mountSource()
		await expect(named.namedFirstLoad).resolves.toBeUndefined()
		error.mockRestore()
	})

	it('is a settled promise on a page without a named source', async () => {
		const named = useNamedSource({ entitySource: '', objects: [] })
		await expect(named.namedFirstLoad).resolves.toBeUndefined()
	})
})
