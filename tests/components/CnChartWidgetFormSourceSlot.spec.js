/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnChartWidgetForm's `source` slot (a host's own source choice inside the
 * form's one Data source section) and its `periodHint` prop (a host that
 * explains its own period hides or replaces the built-in time-range line).
 * launchpad#3738 drew "Data source" twice; launchpad#3735 said the range
 * follows the date chip while the period field started on None.
 */
import { shallowMount } from '@vue/test-utils'
import CnChartWidgetForm from '../../src/components/CnChartWidgetForm/CnChartWidgetForm.vue'

jest.mock('@nextcloud/l10n', () => ({ translate: (app, text) => text }))

/**
 * Mount the form over time (the default breakdown).
 *
 * @param {object} options Mount options merged in.
 * @return {object} The wrapper.
 */
function mountForm(options = {}) {
	return shallowMount(CnChartWidgetForm, options)
}

describe('CnChartWidgetForm — source slot and period hint', () => {
	it('draws the host\'s source choice right under its one Data source heading', () => {
		const wrapper = mountForm({ slots: { source: '<div class="host-choice">A register query</div>' } })
		const headings = wrapper.findAll('h4').map((h) => h.text())
		expect(headings.filter((text) => text === 'Data source')).toHaveLength(1)
		const html = wrapper.html()
		expect(html.indexOf('host-choice')).toBeGreaterThan(html.indexOf('Data source'))
	})

	it('keeps the built-in time-range line without a periodHint', () => {
		expect(mountForm().find('.cn-chart-widget-form__hint').text()).toBe('The time range follows the dashboard date chip.')
	})

	it('shows the host\'s periodHint instead, and nothing for an empty one', () => {
		expect(mountForm({ props: { periodHint: 'Follows the dashboard period once a date field is chosen.' } }).find('.cn-chart-widget-form__hint').text())
			.toBe('Follows the dashboard period once a date field is chosen.')
		expect(mountForm({ props: { periodHint: '' } }).find('.cn-chart-widget-form__hint').exists()).toBe(false)
	})
})
