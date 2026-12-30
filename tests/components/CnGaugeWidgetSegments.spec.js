/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */
import { flushPromises, shallowMount } from '@vue/test-utils'
import CnGaugeWidget from '../../src/components/CnGaugeWidget/CnGaugeWidget.vue'
import { fetchAggregateValue } from '../../src/utils/fetchAggregate.js'

jest.mock('../../src/utils/fetchAggregate.js', () => ({
	fetchAggregateValue: jest.fn(),
}))

const invoiced = { register: 'shillinq', schema: 'ARInvoice', metric: 'sum', field: 'netAmount' }
const weighted = { register: 'pipelinq', schema: 'lead', metric: 'sum', field: 'weightedValue', filter: { status: 'open' } }
const quota = { kind: 'aggregate', register: 'pipelinq', schema: 'salesQuota', metric: 'sum', field: 'quota_amount' }

/**
 * Answer each aggregate by its schema.
 *
 * @param {object} values Schema to value.
 */
function answer(values) {
	fetchAggregateValue.mockImplementation((query) => Promise.resolve(values[query.schema]))
}

describe('CnGaugeWidget segments and target mark', () => {
	beforeEach(() => {
		fetchAggregateValue.mockReset()
	})

	it('sums the segments, fetches each source and the target from its own schema', async () => {
		answer({ ARInvoice: 60000, lead: 20000, salesQuota: 100000 })
		const w = shallowMount(CnGaugeWidget, { propsData: { content: { segments: [{ label: 'Invoiced', source: invoiced }, { label: 'Weighted', source: weighted }], target: quota } } })
		await flushPromises()
		expect(fetchAggregateValue).toHaveBeenCalledWith(invoiced)
		expect(fetchAggregateValue).toHaveBeenCalledWith(weighted)
		expect(fetchAggregateValue).toHaveBeenCalledWith({ register: 'pipelinq', schema: 'salesQuota', metric: 'sum', field: 'quota_amount', filter: {} })
		expect(w.vm.value).toBe(80000)
		expect(w.vm.pctLabel).toBe('80%')
		expect(w.vm.drawnSegments.map((segment) => segment.width)).toEqual(['60%', '20%'])
		expect(w.findAll('[data-testid^="cn-gauge-segment-"]')).toHaveLength(2)
		expect(w.vm.segmentLegend.map((segment) => segment.label)).toEqual(['Invoiced', 'Weighted'])
	})

	it('draws the target mark and scales the bar past the target when asked', async () => {
		answer({ ARInvoice: 90000, lead: 30000, salesQuota: 100000 })
		const w = shallowMount(CnGaugeWidget, { propsData: { content: { segments: [{ source: invoiced }, { source: weighted }], target: quota, targetMark: true } } })
		await flushPromises()
		expect(w.vm.barScale).toBe(120000)
		expect(w.vm.drawnSegments.map((segment) => segment.width)).toEqual(['75%', '25%'])
		const mark = w.find('[data-testid="cn-gauge-target-mark"]')
		expect(mark.exists()).toBe(true)
		expect(w.vm.targetMarkLeft).toBe(`${(100000 / 120000) * 100}%`)
	})

	it('clamps the segments to the full bar without a target mark', async () => {
		answer({ ARInvoice: 90000, lead: 30000, salesQuota: 100000 })
		const w = shallowMount(CnGaugeWidget, { propsData: { content: { segments: [{ source: invoiced }, { source: weighted }], target: quota } } })
		await flushPromises()
		expect(w.vm.drawnSegments.map((segment) => segment.width)).toEqual(['90%', '10%'])
		expect(w.find('[data-testid="cn-gauge-target-mark"]').exists()).toBe(false)
	})

	it('draws exactly as before without segments or targetMark', async () => {
		answer({ lead: 50, salesQuota: 999 })
		const w = shallowMount(CnGaugeWidget, { propsData: { content: { source: weighted, target: { kind: 'aggregate', metric: 'count' } } } })
		await flushPromises()
		expect(fetchAggregateValue).toHaveBeenCalledWith({ register: 'pipelinq', schema: 'lead', metric: 'count', field: undefined, filter: {} })
		expect(w.findAll('[data-testid^="cn-gauge-segment-"]')).toHaveLength(0)
		expect(w.find('[data-testid="cn-gauge-target-mark"]').exists()).toBe(false)
		expect(w.vm.segmentLegend).toEqual([])
		expect(w.find('.cn-gauge-widget__fill').exists()).toBe(true)
	})

	it('uses a segment\'s own colour, else the primary colour and its light shade', () => {
		const w = shallowMount(CnGaugeWidget, { propsData: { content: {} } })
		expect(w.vm.segmentColor({ color: '#123456' }, 0)).toBe('#123456')
		expect(w.vm.segmentColor({}, 0)).toBe('var(--color-primary-element)')
		expect(w.vm.segmentColor({}, 1)).toContain('--color-primary-element-light')
	})
})
