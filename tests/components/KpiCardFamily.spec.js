/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The one-number widgets take the stacked board tile in the board look
 * (nextcloud-vue#3225).
 *
 * @spec openspec/specs/kpi-card-family/spec.md#requirement-the-one-number-widgets-share-the-board-tile
 */
import { shallowMount } from '@vue/test-utils'
import CnDeltaWidget from '../../src/components/CnDeltaWidget/CnDeltaWidget.vue'
import CnGaugeWidget from '../../src/components/CnGaugeWidget/CnGaugeWidget.vue'
import CnStatsBlock from '../../src/components/CnStatsBlock/CnStatsBlock.vue'

jest.mock('../../src/utils/fetchAggregate.js', () => ({
	fetchAggregateValue: jest.fn(),
}))

const board = { cnLook: 'board' }

describe('CnDeltaWidget in the board look', () => {
	const mount = (content, provide = {}) => shallowMount(CnDeltaWidget, { propsData: { content, preview: true }, provide })

	it('draws the stacked board tile without an icon circle when it names no layout', () => {
		const w = mount({ label: 'Comparison', icon: 'Star', sampleValue: 15, samplePrevious: 12 }, board)
		expect(w.vm.cardLayout).toBe('stacked')
		expect(w.classes()).toEqual(expect.arrayContaining(['cn-kpi-card--stacked', 'cn-kpi-card--board']))
		expect(w.find('.cn-delta-widget__icon').exists()).toBe(false)
	})

	it('keeps an explicit horizontal layout and its icon', () => {
		const w = mount({ label: 'Comparison', icon: 'Star', layout: 'horizontal' }, board)
		expect(w.vm.cardLayout).toBe('horizontal')
		expect(w.find('.cn-delta-widget__icon').exists()).toBe(true)
	})

	it('keeps the horizontal card in the Nextcloud look', () => {
		const w = mount({ label: 'Comparison', icon: 'Star' })
		expect(w.vm.cardLayout).toBe('horizontal')
		expect(w.classes()).not.toContain('cn-kpi-card--board')
		expect(w.find('.cn-delta-widget__icon').exists()).toBe(true)
	})

	it('takes content.layout stacked outside the board look too', () => {
		expect(mount({ layout: 'stacked' }).vm.cardLayout).toBe('stacked')
	})
})

describe('CnGaugeWidget in the board look', () => {
	const mount = (provide = {}) => shallowMount(CnGaugeWidget, {
		propsData: { content: { label: 'Utilization', sampleValue: 15, sampleTarget: 100 }, preview: true },
		provide,
	})

	it('draws the stacked board tile: label, percentage as the number, bar, value / target', async () => {
		const w = mount(board)
		await w.vm.$nextTick()
		expect(w.classes()).toEqual(expect.arrayContaining(['cn-kpi-card', 'cn-kpi-card--stacked', 'cn-kpi-card--board', 'cn-gauge-widget--board']))
		expect(w.find('.cn-kpi-card__title').text()).toBe('Utilization')
		expect(w.find('.cn-kpi-card__value').text()).toBe('15%')
		expect(w.find('.cn-gauge-widget__track').exists()).toBe(true)
		expect(w.find('.cn-gauge-widget__foot').text().replace(/\s+/g, ' ')).toBe('15 / 100')
		expect(w.find('.cn-gauge-widget__head').exists()).toBe(false)
	})

	it('keeps its head row in the Nextcloud look', async () => {
		const w = mount()
		await w.vm.$nextTick()
		expect(w.classes()).not.toContain('cn-kpi-card')
		expect(w.find('.cn-gauge-widget__head').exists()).toBe(true)
		expect(w.find('.cn-gauge-widget__pct').text()).toBe('15%')
	})
})

describe('CnStatsBlock in the board look', () => {
	const mount = (propsData, provide = {}) => shallowMount(CnStatsBlock, { propsData: { title: 'Statistic card', count: 15, ...propsData }, provide })

	it('is stacked when it names no layout', () => {
		const w = mount({}, board)
		expect(w.vm.isStacked).toBe(true)
		expect(w.classes()).toContain('cn-kpi-card--stacked')
	})

	it('keeps an explicit vertical or horizontal', () => {
		expect(mount({ vertical: true }, board).vm.isStacked).toBe(false)
		expect(mount({ horizontal: true }, board).vm.isStacked).toBe(false)
	})

	it('keeps the horizontal card in the Nextcloud look', () => {
		const w = mount({})
		expect(w.vm.isStacked).toBe(false)
		expect(w.classes()).toContain('cn-kpi-card--horizontal')
	})
})
