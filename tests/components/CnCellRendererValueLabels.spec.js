/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A badge cell names a stored code by the property's `valueLabels` too, with or
 * without an `enum`: "Actief", not `active`.
 */
import { mount } from '@vue/test-utils'
import CnCellRenderer from '../../src/components/CnCellRenderer/CnCellRenderer.vue'

describe('CnCellRenderer valueLabels', () => {
	it('shows a badge value by its valueLabels', () => {
		const wrapper = mount(CnCellRenderer, {
			propsData: { value: 'active', property: { type: 'string', valueLabels: { active: 'Actief' } }, widget: 'badge' },
		})
		expect(wrapper.text()).toBe('Actief')
	})

	it('leaves a code with no label as it is', () => {
		const wrapper = mount(CnCellRenderer, {
			propsData: { value: 'paused', property: { type: 'string', valueLabels: { active: 'Actief' } }, widget: 'badge' },
		})
		expect(wrapper.text()).toBe('paused')
	})
})
