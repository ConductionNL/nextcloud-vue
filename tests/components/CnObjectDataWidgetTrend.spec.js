/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/pill-and-basis-point-formatters/specs/cell-pill-and-basis-point-formats/spec.md#requirement-a-detail-field-can-show-its-trend-against-the-previous-record
 */
import { mount } from '@vue/test-utils'
import CnObjectDataWidget from '../../src/components/CnObjectDataWidget/CnObjectDataWidget.vue'

const schema = { properties: { vendor: { type: 'string' }, period: { type: 'string' }, score: { type: 'integer', title: 'Score' } } }
const current = { id: '3', vendor: 'v1', period: '2026-12-01', score: 90 }

function build(rows, extra = {}) {
	const fetchCollectionForOptions = jest.fn().mockResolvedValue(rows)
	const wrapper = mount(CnObjectDataWidget, {
		propsData: {
			schema,
			objectData: current,
			objectType: 'reg-sch',
			store: { fetchCollectionForOptions },
			include: ['score'],
			overrides: { score: { trend: { groupBy: 'vendor', orderBy: 'period' }, editable: false } },
			...extra,
		},
		stubs: { NcButton: true },
	})
	return { wrapper, fetchCollectionForOptions }
}

describe('CnObjectDataWidget trend', () => {
	it('reads the series of the record and shows an up arrow', async () => {
		const { wrapper, fetchCollectionForOptions } = build([{ id: '2', vendor: 'v1', period: '2026-11-01', score: 80 }, current])
		await new Promise((resolve) => setTimeout(resolve))
		await wrapper.vm.$nextTick()
		expect(fetchCollectionForOptions).toHaveBeenCalledWith('reg-sch', { vendor: 'v1', _order: { period: 'desc' }, _limit: 100 })
		expect(wrapper.find('[data-testid="cn-object-data-widget-trend"]').text()).toBe('↑')
	})

	it('shows a down arrow when the value fell', async () => {
		const { wrapper } = build([{ id: '2', vendor: 'v1', period: '2026-11-01', score: 95 }])
		await new Promise((resolve) => setTimeout(resolve))
		await wrapper.vm.$nextTick()
		expect(wrapper.find('[data-testid="cn-object-data-widget-trend"]').text()).toBe('↓')
	})

	it('shows no arrow for the first record of its group', async () => {
		const { wrapper } = build([{ id: '1', vendor: 'v2', period: '2026-11-01', score: 5 }])
		await new Promise((resolve) => setTimeout(resolve))
		await wrapper.vm.$nextTick()
		expect(wrapper.find('[data-testid="cn-object-data-widget-trend"]').exists()).toBe(false)
	})

	it('asks for nothing when no field declares a trend', async () => {
		const { fetchCollectionForOptions } = build([], { overrides: {} })
		await new Promise((resolve) => setTimeout(resolve))
		expect(fetchCollectionForOptions).not.toHaveBeenCalled()
	})
})
