/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * A `collectionUrl` list mixes register/schema pairs, while the chip counts
 * can only ask one pair's list endpoint. The chips then show no number rather
 * than the page's own pair's number over a list holding other pairs (#1420).
 */
jest.mock('../../src/utils/fetchFilterCounts.js', () => ({
	__esModule: true,
	fetchFilterCounts: jest.fn(async () => ({ 'tab:0': 7 })),
	fetchListTotal: jest.fn(),
}))

const { fetchFilterCounts } = require('../../src/utils/fetchFilterCounts.js')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

function page(extra) {
	return {
		isNamedSource: false,
		register: 'catalogi',
		exportSchemaSlug: 'publication',
		filter: {},
		effectiveActiveFilters: {},
		countEntries: [{ key: 'tab:0', filter: { status: 'open' } }],
		countRequestKey: 'k',
		$route: { params: {} },
		selfFetchTokenCtx: () => ({}),
		countKeyCarried: null,
		countAnswersCurrentKey: CnIndexPage.methods.countAnswersCurrentKey,
		tabCounts: { 0: 99 },
		savedViewCounts: { mine: 3 },
		...extra,
	}
}

describe('index page counts over a collectionUrl list (#1420)', () => {
	beforeEach(() => fetchFilterCounts.mockClear())

	it('show no number instead of the page pair\'s count', async () => {
		const ctx = page({ isSelfFetchMode: true, collectionUrl: '/apps/opencatalogi/api/publications' })
		await CnIndexPage.methods.loadFilterCounts.call(ctx)
		expect(fetchFilterCounts).not.toHaveBeenCalled()
		expect(ctx.tabCounts).toBeNull()
		expect(ctx.savedViewCounts).toBeNull()
	})

	it('still count a list of the page\'s own pair', async () => {
		const ctx = page({ isSelfFetchMode: true, collectionUrl: '' })
		await CnIndexPage.methods.loadFilterCounts.call(ctx)
		expect(fetchFilterCounts).toHaveBeenCalledTimes(1)
		expect(ctx.tabCounts).toEqual({ 0: 7 })
	})
})
