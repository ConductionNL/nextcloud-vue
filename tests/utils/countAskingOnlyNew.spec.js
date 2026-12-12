/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * An index page whose tabs grow after its first count (dossiq Cases: the
 * case-type tabs arrive with their options) asks only for the new tabs.
 *
 * @spec openspec/specs/workplace-dashboard-primitives/spec.md#requirement-counts-on-filters-and-views
 */
import { carryCountMemo, countAskingOnlyNew } from '../../src/utils/countAskingOnlyNew.js'

const key = (t) => JSON.stringify({ r: 'dossiq', s: 'case', t })
const entry = (k, filter) => ({ key: k, filter })
const countEach = jest.fn(async ({ entries }) => Object.fromEntries(entries.map((e) => [e.key, Object.keys(e.filter).length * 10 + 1])))

function deferred() {
	let resolve
	const promise = new Promise((r) => {
		resolve = r
	})
	return { promise, resolve }
}

describe('countAskingOnlyNew', () => {
	beforeEach(() => countEach.mockClear())

	it('asks only for filters the page has not counted yet', async () => {
		const page = {}
		const first = [entry('tab:0', { a: 1 }), entry('tab:1', { b: 1 })]
		const second = [...first, entry('tab:2', { c: 1, d: 2 })]
		expect(await countAskingOnlyNew(page, { register: 'dossiq', schema: 'case', requestKey: key(5), entries: first, via: 'list' }, countEach)).toEqual({ 'tab:0': 11, 'tab:1': 11 })
		const counts = await countAskingOnlyNew(page, { register: 'dossiq', schema: 'case', requestKey: key(5), entries: second, via: 'list' }, countEach)
		expect(counts).toEqual({ 'tab:0': 11, 'tab:1': 11, 'tab:2': 21 })
		expect(countEach).toHaveBeenCalledTimes(2)
		expect(countEach.mock.calls[1][0].entries.map((e) => e.key)).toEqual(['tab:2'])
		expect(countEach.mock.calls[1][0].via).toBe('list')
	})

	it('shares a count still on its way with the next load', async () => {
		const page = {}
		const gate = deferred()
		const slow = jest.fn(async ({ entries }) => {
			await gate.promise
			return Object.fromEntries(entries.map((e) => [e.key, 7]))
		})
		const a = countAskingOnlyNew(page, { register: 'r', schema: 's', requestKey: key(3), entries: [entry('tab:0', { a: 1 })] }, slow)
		const b = countAskingOnlyNew(page, { register: 'r', schema: 's', requestKey: key(3), entries: [entry('tab:0', { a: 1 }), entry('view:x', { x: 1 })] }, slow)
		gate.resolve()
		expect(await a).toEqual({ 'tab:0': 7 })
		expect(await b).toEqual({ 'tab:0': 7, 'view:x': 7 })
		expect(slow).toHaveBeenCalledTimes(2)
		expect(slow.mock.calls[1][0].entries.map((e) => e.key)).toEqual(['view:x'])
	})

	it('counts everything again when the list total, base filter or schema changes', async () => {
		const page = {}
		const entries = [entry('tab:0', { a: 1 })]
		await countAskingOnlyNew(page, { register: 'r', schema: 's', requestKey: key(3), entries }, countEach)
		await countAskingOnlyNew(page, { register: 'r', schema: 's', requestKey: key(4), entries }, countEach)
		await countAskingOnlyNew(page, { register: 'r', schema: 's', requestKey: key(4), entries, baseFilter: { z: 1 } }, countEach)
		await countAskingOnlyNew(page, { register: 'r', schema: 'other', requestKey: key(4), entries, baseFilter: { z: 1 } }, countEach)
		expect(countEach).toHaveBeenCalledTimes(4)
	})

	it('asks once for two entries with the same filter, answering both keys', async () => {
		const counts = await countAskingOnlyNew({}, { register: 'r', schema: 's', requestKey: key(1), entries: [entry('tab:0', { a: 1 }), entry('view:v', { a: 1 })] }, countEach)
		expect(countEach.mock.calls[0][0].entries).toHaveLength(1)
		expect(counts).toEqual({ 'tab:0': 11, 'view:v': 11 })
	})

	it('leaves a failed count out and asks for it again next load', async () => {
		const page = {}
		const flaky = jest.fn()
			.mockRejectedValueOnce(new Error('down'))
			.mockResolvedValueOnce({ 'tab:0': 2 })
		const entries = [entry('tab:0', { a: 1 })]
		expect(await countAskingOnlyNew(page, { register: 'r', schema: 's', requestKey: key(1), entries }, flaky)).toEqual({})
		expect(await countAskingOnlyNew(page, { register: 'r', schema: 's', requestKey: key(1), entries }, flaky)).toEqual({ 'tab:0': 2 })
		expect(flaky).toHaveBeenCalledTimes(2)
	})

	it('treats an unreadable count key as total 0', async () => {
		expect(await countAskingOnlyNew({}, { register: 'r', schema: 's', requestKey: 'k', entries: [entry('tab:0', {})] }, countEach)).toEqual({ 'tab:0': 1 })
	})

	it('keeps the counts asked before the list\'s first total, so tabs added after it are asked alone', async () => {
		const page = {}
		const first = [entry('tab:0', { a: 1 }), entry('view:x', { x: 1 })]
		await countAskingOnlyNew(page, { register: 'dossiq', schema: 'case', requestKey: key(0), entries: first }, countEach)
		carryCountMemo(page, key(0), key(14))
		const counts = await countAskingOnlyNew(page, { register: 'dossiq', schema: 'case', requestKey: key(14), entries: [...first, entry('view:y', { y: 1 })] }, countEach)
		expect(counts).toEqual({ 'tab:0': 11, 'view:x': 11, 'view:y': 11 })
		expect(countEach).toHaveBeenCalledTimes(2)
		expect(countEach.mock.calls[1][0].entries.map((e) => e.key)).toEqual(['view:y'])
	})

	it('carries nothing when the memo belongs to another total or there is none', async () => {
		const page = {}
		carryCountMemo(page, key(0), key(14))
		expect(page.countMemo).toBeUndefined()
		await countAskingOnlyNew(page, { register: 'r', schema: 's', requestKey: key(3), entries: [entry('tab:0', { a: 1 })] }, countEach)
		const scope = page.countMemo.scope
		carryCountMemo(page, key(0), key(14))
		expect(page.countMemo.scope).toBe(scope)
		page.countMemo.scope = 'not json'
		expect(() => carryCountMemo(page, key(3), key(14))).not.toThrow()
	})
})
