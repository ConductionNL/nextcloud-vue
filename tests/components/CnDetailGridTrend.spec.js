/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnDetailGrid's previous-record trend (nextcloud-vue#3785): a numeric item with
 * a `previousValue` shows up, down or equal beside its value.
 *
 * @spec openspec/changes/pill-and-basis-point-formatters/specs/cell-pill-and-basis-point-formats/spec.md#requirement-a-detail-field-can-show-its-trend-against-the-previous-record
 */

import { mount } from '@vue/test-utils'

const CnDetailGrid = require('../../src/components/CnDetailGrid/CnDetailGrid.vue').default

/**
 * The trend element of a grid with one item.
 *
 * @param {object} item The item.
 * @return {object} The wrapper of the trend element.
 */
function trendOf(item) {
	return mount(CnDetailGrid, { propsData: { items: [{ label: 'Score', ...item }] } }).find('[data-testid="cn-detail-grid-trend"]')
}

describe('CnDetailGrid — previous-record trend', () => {
	it('shows an up trend when the value rose', () => {
		const trend = trendOf({ value: 82, previousValue: 75 })

		expect(trend.exists()).toBe(true)
		expect(trend.text()).toBe('↑')
		expect(trend.classes()).toContain('cn-detail-grid__trend--up')
		expect(trend.attributes('aria-label')).toBe('Up from 75')
	})

	it('shows a down trend with the shown previous value', () => {
		const trend = trendOf({ value: '7.5', previousValue: 9, previousDisplay: '9,0%' })

		expect(trend.text()).toBe('↓')
		expect(trend.classes()).toContain('cn-detail-grid__trend--down')
		expect(trend.attributes('title')).toBe('Down from 9,0%')
	})

	it('shows an equal trend when nothing changed', () => {
		const trend = trendOf({ value: 60, previousValue: 60 })

		expect(trend.text()).toBe('=')
		expect(trend.attributes('aria-label')).toBe('Same as before')
	})

	it('shows no trend without a previous record or for a value that is not a number', () => {
		expect(trendOf({ value: 60 }).exists()).toBe(false)
		expect(trendOf({ value: 60, previousValue: null }).exists()).toBe(false)
		expect(trendOf({ value: 'Preferred', previousValue: 3 }).exists()).toBe(false)
		expect(trendOf({ value: null, previousValue: 3 }).exists()).toBe(false)
	})
})
