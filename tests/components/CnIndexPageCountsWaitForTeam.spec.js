/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Counts whose filters still hold the `@myTeam` token wait for the team, so
 * no count goes out with the literal token.
 */
jest.mock('../../src/utils/fetchFilterCounts.js', () => ({
	__esModule: true,
	fetchFilterCounts: jest.fn(async () => ({ 'tab:0': 3 })),
	fetchListTotals: jest.fn(async () => ({})),
}))
jest.mock('../../src/utils/myTeam.js', () => {
	const actual = jest.requireActual('../../src/utils/myTeam.js')
	return { ...actual, loadMyTeam: jest.fn() }
})

const { fetchFilterCounts } = require('../../src/utils/fetchFilterCounts.js')
const { loadMyTeam } = require('../../src/utils/myTeam.js')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

const { loadFilterCounts } = CnIndexPage.methods

/**
 * A page context counting one tab within the active filters.
 *
 * @param {object} activeFilters The active filters.
 * @return {object} The context.
 */
function ctx(activeFilters) {
	return {
		countRequestKey: 'k1',
		isNamedSource: false,
		exportSchemaSlug: 'case',
		register: 'dossiq',
		filter: {},
		$route: { params: {} },
		selfFetchTokenCtx: () => ({}),
		countKeyCarried: null,
		countAnswersCurrentKey: CnIndexPage.methods.countAnswersCurrentKey,
		countEntries: [{ key: 'tab:0', filter: { status: 'open' } }],
		effectiveActiveFilters: activeFilters,
		tabCounts: null,
		savedViewCounts: null,
	}
}

describe('CnIndexPage counts and the @myTeam token', () => {
	beforeEach(() => {
		fetchFilterCounts.mockClear()
		loadMyTeam.mockReset()
	})

	it('counts at once when no filter names the team', async () => {
		const c = ctx({ assignee: 'admin' })
		await loadFilterCounts.call(c)
		expect(loadMyTeam).not.toHaveBeenCalled()
		expect(fetchFilterCounts).toHaveBeenCalledTimes(1)
		expect(c.tabCounts).toEqual({ 0: 3 })
	})

	it('waits for the team, then counts with the filters as they are then', async () => {
		const c = ctx({ assignedGroup: '@myTeam' })
		loadMyTeam.mockImplementation(async () => {
			c.effectiveActiveFilters = { assignedGroup: 'team-a' }
			return 'team-a'
		})
		await loadFilterCounts.call(c)
		expect(loadMyTeam).toHaveBeenCalledTimes(1)
		expect(fetchFilterCounts).toHaveBeenCalledTimes(1)
		expect(fetchFilterCounts.mock.calls[0][0].entries[0].filter).toEqual({ assignedGroup: 'team-a', status: 'open' })
	})

	it('leaves the counting to the newer load when the key moved on while it waited', async () => {
		const c = ctx({ assignedGroup: '@myTeam' })
		loadMyTeam.mockImplementation(async () => {
			c.countRequestKey = 'k2'
			return 'team-a'
		})
		await loadFilterCounts.call(c)
		expect(fetchFilterCounts).not.toHaveBeenCalled()
		expect(c.tabCounts).toBeNull()
	})
})
