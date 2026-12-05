/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnDataTable `loadingPlaceholder`: a list in a dashboard widget waits in the
 * rows it loads into instead of a spinner (widget-placeholder-row-variants).
 *
 * @spec openspec/changes/archive/2026-12-05-widget-placeholder-row-variants/tasks.md#task-5
 */
const { mount } = require('@vue/test-utils')
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default

const columns = [{ key: 'title', label: 'Title' }]

describe('CnDataTable loadingPlaceholder', () => {
	it('keeps the spinner without it', () => {
		const wrapper = mount(CnDataTable, { propsData: { columns, rows: [], loading: true } })
		const loading = wrapper.find('[data-testid="cn-object-list-loading"]')
		expect(loading.find('.cn-widget-placeholder').exists()).toBe(false)
		expect(loading.text()).toContain('Loading')
	})

	it('draws placeholder rows of the shape, the text for assistive technology only', () => {
		const wrapper = mount(CnDataTable, { propsData: { columns, rows: [], loading: true, loadingPlaceholder: 'marked', loadingRows: 4 } })
		const loading = wrapper.find('[data-testid="cn-object-list-loading"]')
		expect(loading.find('.cn-widget-placeholder').attributes('data-shape')).toBe('marked')
		expect(loading.findAll('.cn-widget-placeholder__mark')).toHaveLength(4)
		expect(loading.find('p').classes()).toContain('hidden-visually')
		expect(wrapper.find('.loading-icon, .icon-loading').exists()).toBe(false)
	})

	it('shows the rows once loaded', () => {
		const wrapper = mount(CnDataTable, { propsData: { columns, rows: [{ id: 1, title: 'A' }], loading: false, loadingPlaceholder: 'marked' } })
		expect(wrapper.find('.cn-widget-placeholder').exists()).toBe(false)
	})
})
