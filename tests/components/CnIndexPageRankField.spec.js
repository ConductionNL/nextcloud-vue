/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An index page with `rankField` orders its rows by that field and writes the
 * moved record's rank onto the record, saving only what changed.
 *
 * @spec openspec/changes/index-rank-field/specs/index-page/spec.md
 */
jest.mock('@nextcloud/dialogs', () => ({ showError: jest.fn(), showSuccess: jest.fn() }))

import { showError } from '@nextcloud/dialogs'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'
import { ranksAfterMove, sortByRank } from '../../src/components/CnIndexPage/rankOrder.js'

const rows = [
	{ id: 'a', rank: 1 },
	{ id: 'b', rank: 2 },
	{ id: 'c', rank: 3 },
	{ id: 'd', rank: 4 },
]

describe('sortByRank', () => {
	it('orders rows ascending and puts unranked rows last in loaded order', () => {
		const out = sortByRank([{ id: 'x' }, { id: 'c', rank: 3 }, { id: 'a', rank: 1 }, { id: 'y' }], 'rank')
		expect(out.map((r) => r.id)).toEqual(['a', 'c', 'x', 'y'])
	})
})

describe('ranksAfterMove', () => {
	it('gives the moved row a rank between its new neighbours and saves only that row', () => {
		expect(ranksAfterMove(rows, 'd', 1, 'rank')).toEqual({ d: 1.5 })
	})

	it('puts a row before the first and after the last without touching the others', () => {
		expect(ranksAfterMove(rows, 'c', 0, 'rank')).toEqual({ c: 0 })
		expect(ranksAfterMove(rows, 'a', 3, 'rank')).toEqual({ a: 5 })
	})

	it('renumbers only the rows that change when neighbours share a rank', () => {
		const tied = [{ id: 'a', rank: 1 }, { id: 'b', rank: 1 }, { id: 'c', rank: 1 }]
		expect(ranksAfterMove(tied, 'c', 1, 'rank')).toEqual({ b: 3, c: 2 })
	})

	it('does nothing for a drop in place or an unknown row', () => {
		expect(ranksAfterMove(rows, 'b', 1, 'rank')).toEqual({})
		expect(ranksAfterMove(rows, 'zzz', 1, 'rank')).toEqual({})
	})
})

/**
 * A page context with a rank field.
 *
 * @param {object} over Overrides.
 * @return {object} The context.
 */
function page(over = {}) {
	const ctx = {
		rankField: 'rank',
		rowKey: 'id',
		objectType: 'task',
		rankPatches: {},
		effectiveSortKey: null,
		effectiveActiveFilters: {},
		searchTermForRank: '',
		rankListFitsOnePage: true,
		isSelfFetchMode: false,
		searchValue: '',
		displayObjects: rows,
		store: { saveObject: jest.fn().mockResolvedValue({}), getError: () => null },
		$emit: jest.fn(),
		...over,
	}
	ctx.rankOrderActive = CnIndexPage.computed.rankOrderActive.call(ctx)
	ctx.rankListFitsOnePage = over.rankListFitsOnePage ?? CnIndexPage.computed.rankListFitsOnePage.call(ctx)
	ctx.rankOrderReady = CnIndexPage.computed.rankOrderReady.call(ctx)
	return ctx
}

describe('CnIndexPage rankField', () => {
	beforeEach(() => showError.mockClear())

	it('is orderable with a rank field and no sort or filter, and hints otherwise', () => {
		expect(CnIndexPage.computed.rankHintVisible.call(page())).toBe(false)
		const sorted = page({ effectiveSortKey: 'title' })
		expect(CnIndexPage.computed.rankHintVisible.call({ ...sorted, rankOrderReady: sorted.rankOrderReady })).toBe(true)
		const filtered = page({ effectiveActiveFilters: { status: 'open' } })
		expect(filtered.rankOrderReady).toBe(false)
		expect(CnIndexPage.computed.rankHintVisible.call(filtered)).toBe(true)
	})

	it('writes the moved record and emits rank-change', async () => {
		const ctx = page()
		await CnIndexPage.methods.moveRowByRank.call(ctx, 'd', 1)
		expect(ctx.store.saveObject).toHaveBeenCalledTimes(1)
		expect(ctx.store.saveObject).toHaveBeenCalledWith('task', { id: 'd', rank: 1.5 })
		expect(ctx.$emit).toHaveBeenCalledWith('rank-change', { id: 'd', ranks: { d: 1.5 } })
		expect(ctx.rankPatches).toEqual({ d: 1.5 })
	})

	it('puts the rows back and shows the error when the save is refused', async () => {
		const ctx = page({ store: { saveObject: jest.fn().mockResolvedValue(null), getError: () => ({ message: 'No access' }) } })
		await CnIndexPage.methods.moveRowByRank.call(ctx, 'd', 1)
		expect(ctx.rankPatches).toEqual({})
		expect(ctx.$emit).not.toHaveBeenCalled()
		expect(showError).toHaveBeenCalledWith('No access')
	})

	it('does nothing while a sort or filter hides the order', async () => {
		const ctx = page({ effectiveSortKey: 'title' })
		await CnIndexPage.methods.moveRowByRank.call(ctx, 'd', 1)
		expect(ctx.store.saveObject).not.toHaveBeenCalled()
	})

	it('patches the ranks of a move over the loaded rows', () => {
		const ctx = page({ rankPatches: { d: 1.5 } })
		const out = CnIndexPage.methods.withRankPatches.call(ctx, rows)
		expect(sortByRank(out, 'rank').map((r) => r.id)).toEqual(['a', 'd', 'b', 'c'])
	})
})

describe('CnIndexPage Move up and Move down', () => {
	it('offers Move up and Move down in the middle, and one at each end', () => {
		const ctx = page()
		const ids = (row) => CnIndexPage.methods.rankMoveActionsFor.call(ctx, row).map((a) => a.id)
		expect(ids(rows[1])).toEqual(['rank-move-up', 'rank-move-down'])
		expect(ids(rows[0])).toEqual(['rank-move-down'])
		expect(ids(rows[3])).toEqual(['rank-move-up'])
	})

	it('offers none while a sort hides the order', () => {
		const ctx = page({ effectiveSortKey: 'title' })
		expect(CnIndexPage.methods.rankMoveActionsFor.call(ctx, rows[1])).toEqual([])
	})

	it('moving a row down writes the rank between its new neighbours', async () => {
		const ctx = page()
		ctx.moveRowByRank = CnIndexPage.methods.moveRowByRank
		const bound = { ...ctx, moveRowByRank: (id, to) => CnIndexPage.methods.moveRowByRank.call(ctx, id, to) }
		const down = CnIndexPage.methods.rankMoveActionsFor.call(bound, rows[0]).find((a) => a.id === 'rank-move-down')
		await down.handler()
		expect(ctx.store.saveObject).toHaveBeenCalledWith('task', { id: 'a', rank: 2.5 })
	})
})

describe('CnIndexPage rankField over several pages', () => {
	it('is not reorderable when the list has more than one page, so no page-local rank is written', async () => {
		const ctx = page({ effectivePagination: { page: 2, pages: 3 } })
		expect(ctx.rankOrderReady).toBe(false)
		expect(CnIndexPage.computed.rankHintVisible.call(ctx)).toBe(true)
		await CnIndexPage.methods.moveRowByRank.call(ctx, 'd', 1)
		expect(ctx.store.saveObject).not.toHaveBeenCalled()
	})

	it('keeps the ranks already stored when a later save in a renumber is refused', async () => {
		const tied = [{ id: 'a', rank: 1 }, { id: 'b', rank: 1 }, { id: 'c', rank: 1 }]
		const saveObject = jest.fn().mockResolvedValueOnce({}).mockResolvedValue(null)
		const ctx = page({ displayObjects: tied, store: { saveObject, getError: () => null } })
		await CnIndexPage.methods.moveRowByRank.call(ctx, 'c', 1)
		expect(Object.keys(ctx.rankPatches)).toEqual(['c'])
	})
})
