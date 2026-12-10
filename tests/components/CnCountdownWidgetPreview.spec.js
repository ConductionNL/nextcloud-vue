/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnCountdownWidget in a widget picker's miniature (shared-widget-gallery
 * task 1.3): it counts down to content.sampleRecord, not a bound record.
 */
import { mount } from '@vue/test-utils'
import CnCountdownWidget from '../../src/components/CnCountdownWidget/CnCountdownWidget.vue'

const inDays = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)

describe('CnCountdownWidget preview', () => {
	it('counts down to the sample record', () => {
		const wrapper = mount(CnCountdownWidget, {
			props: { preview: true, content: { label: 'Decision due', field: 'deadline', sampleRecord: { deadline: inDays(12) } } },
		})
		expect(wrapper.text()).toContain('Decision due')
		expect(wrapper.text()).toMatch(/1[12]/)
	})

	it('ignores a bound record in preview', () => {
		const wrapper = mount(CnCountdownWidget, {
			props: { preview: true, objectData: { deadline: inDays(40) }, content: { field: 'deadline', sampleRecord: { deadline: inDays(5) } } },
		})
		expect(wrapper.text()).not.toMatch(/\b(39|40)\b/)
	})
})
