/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * CnChartWidget `dataSource.bucket.seriesFields`: several metric fields of one
 * schema become one series each. Without it the bucket is read as before.
 */

import { expandSeriesFields, mergeSeriesGroups } from '../../src/components/CnChartWidget/CnChartWidget.vue'

describe('expandSeriesFields', () => {
	it('leaves a bucket without seriesFields unchanged', () => {
		const bucket = { field: 'measuredAt', interval: 'hour', metric: 'avg', metricField: 'weekPercent' }
		expect(expandSeriesFields(bucket)).toBe(bucket)
	})

	it('reads the first field as the bucket metric and the others as extra sources', () => {
		const out = expandSeriesFields({ field: 'measuredAt', metric: 'avg', seriesFields: ['prsOpen', 'prsApproved'] })
		expect(out.metricField).toBe('prsOpen')
		expect(out.name).toBe('prsOpen')
		expect(out.sources).toEqual([{ metricField: 'prsApproved', name: 'prsApproved' }])
	})

	it('keeps sources that were already declared after the series fields', () => {
		const declared = { schema: 'other', name: 'Other' }
		const out = expandSeriesFields({ field: 'measuredAt', seriesFields: ['a', 'b'], sources: [declared] })
		expect(out.sources).toEqual([{ metricField: 'b', name: 'b' }, declared])
	})
})

describe('mergeSeriesGroups', () => {
	it('draws one series per value on the sorted union of the keys, with a null gap', () => {
		const out = mergeSeriesGroups([
			{ name: 'cc', groups: [{ key: '2026-12-30T10', value: 4 }, { key: '2026-12-30T12', value: 6 }] },
			{ name: 'bb', groups: [{ key: '2026-12-30T11', value: 5 }, { key: '2026-12-30T12', value: 7 }] },
		])
		expect(out.keys).toEqual(['2026-12-30T10', '2026-12-30T11', '2026-12-30T12'])
		expect(out.series).toEqual([
			{ name: 'cc', data: [4, null, 6] },
			{ name: 'bb', data: [null, 5, 7] },
		])
	})

	it('keeps a real zero as zero and not as a gap', () => {
		const out = mergeSeriesGroups([{ name: 'cc', groups: [{ key: 'a', value: 0 }] }])
		expect(out.series[0].data).toEqual([0])
	})

	it('returns no series for no values', () => {
		expect(mergeSeriesGroups([])).toEqual({ keys: [], series: [] })
	})
})
