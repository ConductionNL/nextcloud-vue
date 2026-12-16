/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnChartWidget in a widget picker's miniature (shared-widget-gallery
 * task 1.3): content.sampleSeries as a content.chartKind chart, no request.
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnChartWidget from '../../src/components/CnChartWidget/CnChartWidget.vue'

/** The plain chart the preview draws (findAllComponents leaves the mounted widget out). */
function innerChart(wrapper) {
	const charts = wrapper.findAllComponents({ name: 'CnChartWidget' })
	expect(charts).toHaveLength(1)
	expect(charts[0].vm).not.toBe(wrapper.vm)
	return charts[0]
}

describe('CnChartWidget preview', () => {
	afterEach(() => jest.restoreAllMocks())

	it('draws the sample series as a plain chart without reading anything', async () => {
		const get = jest.spyOn(axios, 'get').mockResolvedValue({ data: {} })
		const wrapper = mount(CnChartWidget, {
			props: {
				preview: true,
				dataSource: { register: 'r', schema: 's', bucket: { field: 'created', interval: 'month', metric: 'count' } },
				content: { chartKind: 'bar', sampleSeries: [{ name: 'Cases', data: [1, 2, 3] }], sampleCategories: ['Jan', 'Feb', 'Mar'] },
			},
		})
		await flushPromises()
		expect(get).not.toHaveBeenCalled()
		const inner = innerChart(wrapper)
		expect(inner.attributes('data-testid')).toBe('cn-chart-widget-preview')
		expect(inner.props('type')).toBe('bar')
		expect(inner.props('series')).toEqual([{ name: 'Cases', data: [1, 2, 3] }])
		expect(inner.props('categories')).toEqual(['Jan', 'Feb', 'Mar'])
		expect(inner.props('dataSource')).toBeNull()
		expect(inner.props('toolbar')).toBe(false)
		expect(inner.props('legend')).toBe(false)
		expect(inner.props('preview')).toBe(false)
		expect(wrapper.element).toBe(inner.element)
	})

	it('draws an area chart when the sample names no kind', async () => {
		const wrapper = mount(CnChartWidget, { props: { preview: true, content: { sampleSeries: [] } } })
		await flushPromises()
		expect(innerChart(wrapper).props('type')).toBe('area')
	})
})
