/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A detail item with `compute` shows the value derived from the object, through
 * its formatter (nextcloud-vue#3782).
 *
 * @spec openspec/changes/computed-fields-and-buckets/specs/computed-fields/spec.md
 */
const { mount } = require('@vue/test-utils')
const CnDetailGrid = require('../../src/components/CnDetailGrid/CnDetailGrid.vue').default

function values(object, items, cnFormatters = {}) {
	const wrapper = mount(CnDetailGrid, {
		propsData: { object, items },
		provide: { cnFormatters },
		stubs: { CnTranslatedBadge: true },
	})
	return wrapper.findAll('.cn-detail-grid__value').map((w) => w.text())
}

describe('CnDetailGrid: computed items', () => {
	const run = {
		startedAt: '2026-12-01T08:00:00Z',
		endedAt: '2026-12-01T10:30:00Z',
		status: 'done',
		lines: [{ amount: 12.5 }, { amount: 7.5 }],
	}

	it('shows a duration, a sum with its formatter and a label map', () => {
		const currency = (value, row, property, options) => `${options.symbol} ${value.toFixed(2)}`
		expect(values(run, [
			{ label: 'Duration', compute: { kind: 'duration', from: 'startedAt', to: 'endedAt', unit: 'minutes' } },
			{ label: 'Total', compute: { kind: 'sum', of: 'lines', field: 'amount' }, formatter: 'currency', formatterOptions: { symbol: '€' } },
			{ label: 'Status', compute: { kind: 'map', field: 'status', labels: { done: 'Finished' } } },
		], { currency })).toEqual(['150', '€ 20.00', 'Finished'])
	})

	it('shows the empty placeholder when the inputs are missing', () => {
		const wrapper = mount(CnDetailGrid, {
			propsData: { object: {}, items: [{ label: 'Total', compute: { kind: 'sum', of: 'lines', field: 'amount' } }] },
			stubs: { CnTranslatedBadge: true },
		})
		const value = wrapper.find('.cn-detail-grid__value')
		expect(value.text()).toBe('-')
		expect(value.classes()).toContain('cn-detail-grid__value--empty')
	})

	it('keeps a plain item as before', () => {
		expect(values(run, [{ label: 'Plain', value: 'As given' }])).toEqual(['As given'])
	})
})
