/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * CnChartWidget `dataSource.bucket.seriesFields`: several metric fields of one
 * schema become one series each. Without it the bucket is read as before.
 */

import { expandSeriesFields } from '../../src/components/CnChartWidget/CnChartWidget.vue'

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
