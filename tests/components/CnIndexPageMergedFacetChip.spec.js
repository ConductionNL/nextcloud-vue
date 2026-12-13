/**
 * #2204: a side-panel option that merges buckets sharing a label (the
 * statuses of several case types named "Ontvangen") holds their values
 * joined; its active-filter chip names it once, by that shared label.
 */
import CnIndexPage from '@/components/CnIndexPage/CnIndexPage.vue'
import { MERGED_SEPARATOR } from '@/utils/facets.js'

function context() {
	const ctx = {
		filterLabels: {},
		refLabels: {},
		filterMenuFields: [],
		effectiveSchema: { properties: { status: { type: 'string' } } },
		effectiveFacetData: {
			status: {
				values: [
					{ value: 'aaa-1', label: 'Ontvangen', count: 4 },
					{ value: 'bbb-2', label: 'Ontvangen', count: 3 },
					{ value: 'ccc-3', label: 'Besluit', count: 1 },
				],
			},
		},
		cnTranslate: (s) => s,
		isGroupFilter: () => false,
		sidebar: {},
		sourceConfig: {},
	}
	ctx.activeFilterValueLabel = CnIndexPage.methods.activeFilterValueLabel.bind(ctx)
	return ctx
}

describe('CnIndexPage chip for a merged facet option (#2204)', () => {
	it('names a merged option once, by its shared label', () => {
		const ctx = context()
		expect(ctx.activeFilterValueLabel('status', `aaa-1${MERGED_SEPARATOR}bbb-2`)).toBe('Ontvangen')
	})

	it('names a single bucket as before', () => {
		const ctx = context()
		expect(ctx.activeFilterValueLabel('status', 'ccc-3')).toBe('Besluit')
	})
})
