/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The quick-filter counts asked at mount are not asked again because the
 * list's first answer brought its total; a later change of the total is.
 * The counts asked at mount are still shown when they arrive after that total.
 */
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

const { onlyFirstTotalArrived, countAnswersCurrentKey } = CnIndexPage.methods
const countWatcher = CnIndexPage.watch.countRequestKey.handler
const loadingWatcher = CnIndexPage.watch.effectiveLoading

const key = (t, extra = {}) => JSON.stringify({ r: 'reg', s: 'sch', f: null, a: { state: 'open' }, e: [{ key: 'tab:1' }], t, ...extra })

describe('CnIndexPage counts on the first load', () => {
	it('needs no new counts when only the first total arrived', () => {
		const ctx = { countsFirstLoadDone: false }
		expect(onlyFirstTotalArrived.call(ctx, key(12), key(0))).toBe(true)
	})

	it('asks again for any other change, for a total that changes later, and on the first run', () => {
		expect(onlyFirstTotalArrived.call({ countsFirstLoadDone: false }, key(12, { a: { state: 'done' } }), key(0))).toBe(false)
		expect(onlyFirstTotalArrived.call({ countsFirstLoadDone: false }, key(13), key(12))).toBe(false)
		expect(onlyFirstTotalArrived.call({ countsFirstLoadDone: true }, key(1), key(0))).toBe(false)
		expect(onlyFirstTotalArrived.call({ countsFirstLoadDone: false }, key(0), undefined)).toBe(false)
		expect(onlyFirstTotalArrived.call({ countsFirstLoadDone: false }, '', key(0))).toBe(false)
	})

	it('the watcher skips the load only for that change', () => {
		const ctx = { countsFirstLoadDone: false, loadFilterCounts: jest.fn(), onlyFirstTotalArrived }
		countWatcher.call(ctx, key(0), undefined)
		countWatcher.call(ctx, key(12), key(0))
		expect(ctx.loadFilterCounts).toHaveBeenCalledTimes(1)
		countWatcher.call(ctx, key(12, { a: null }), key(12))
		expect(ctx.loadFilterCounts).toHaveBeenCalledTimes(2)
	})

	it('keeps the counts asked at mount when the first total arrives before them', () => {
		const ctx = { countsFirstLoadDone: false, countKeyCarried: null, loadFilterCounts: jest.fn(), onlyFirstTotalArrived }
		countWatcher.call(ctx, key(12), key(0))
		ctx.countRequestKey = key(12)
		expect(countAnswersCurrentKey.call(ctx, key(0))).toBe(true)
		expect(countAnswersCurrentKey.call(ctx, key(12))).toBe(true)

		// Any other change since drops them, as before.
		ctx.countRequestKey = key(13)
		expect(countAnswersCurrentKey.call(ctx, key(0))).toBe(false)
		expect(countAnswersCurrentKey.call({ countKeyCarried: null, countRequestKey: key(12) }, key(0))).toBe(false)
	})

	it('marks the first load over a tick after loading ends, so the first record added recounts', async () => {
		const ctx = { countsFirstLoadDone: false, pendingScanOpen: null, $nextTick: (fn) => Promise.resolve().then(fn) }
		loadingWatcher.call(ctx, true)
		expect(ctx.countsFirstLoadDone).toBe(false)
		loadingWatcher.call(ctx, false)
		expect(ctx.countsFirstLoadDone).toBe(false)
		await Promise.resolve()
		expect(ctx.countsFirstLoadDone).toBe(true)
		expect(onlyFirstTotalArrived.call(ctx, key(1), key(0))).toBe(false)
	})

	it('the watcher keeps the count memo when only the first total arrived', () => {
		const scope = (t) => JSON.stringify({ r: 'reg', s: 'sch', b: null, t })
		const ctx = { countsFirstLoadDone: false, countKeyCarried: null, countMemo: { scope: scope(0), byFilter: new Map() }, loadFilterCounts: jest.fn(), onlyFirstTotalArrived }
		countWatcher.call(ctx, key(12), key(0))
		expect(ctx.countMemo.scope).toBe(scope(12))
		expect(ctx.loadFilterCounts).not.toHaveBeenCalled()
	})
})
