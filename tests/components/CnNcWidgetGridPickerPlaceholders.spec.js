/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnNcWidgetGridPicker: no two placeholders alike, and a cut-off name can be
 * read in full (nextcloud-vue#3257).
 */
import { mount } from '@vue/test-utils'
import CnNcWidgetGridPicker from '@/components/CnNcWidgetGridPicker/CnNcWidgetGridPicker.vue'

const WIDGETS = [
	{ id: 'cases', title: 'Cases overview' },
	{ id: 'catalogi', title: 'Catalogi Overview' },
	{ id: 'stalled', title: 'Stalled cases' },
	{ id: 'start', title: 'Start case' },
	{ id: 'or', title: 'OpenRegister integrations', iconUrl: '/apps/openregister/img/app-dark.svg' },
	{ id: 'co1', title: 'Co' },
	{ id: 'co2', title: 'Co' },
]

describe('CnNcWidgetGridPicker placeholders', () => {
	it('gives no two widgets the same letters', () => {
		const wrapper = mount(CnNcWidgetGridPicker, { propsData: { widgets: WIDGETS } })
		const letters = wrapper.findAll('.cn-nc-widget-grid-picker__icon--placeholder').map((p) => p.text())
		expect(letters).toHaveLength(6)
		expect(new Set(letters).size).toBe(6)
		expect(letters[0]).toBe('CO')
		expect(letters[2]).toBe('SC')
	})

	it('keeps the usual initials when nothing collides', () => {
		const wrapper = mount(CnNcWidgetGridPicker, { propsData: { widgets: [{ id: 'a', title: 'Stalled cases' }, { id: 'b', title: 'Mail' }] } })
		const letters = wrapper.findAll('.cn-nc-widget-grid-picker__icon--placeholder').map((p) => p.text())
		expect(letters).toEqual(['SC', 'MA'])
	})

	it('names every card in full on hover', () => {
		const wrapper = mount(CnNcWidgetGridPicker, { propsData: { widgets: WIDGETS } })
		const cards = wrapper.findAll('.cn-nc-widget-grid-picker__card')
		expect(cards[4].attributes('title')).toBe('OpenRegister integrations')
	})
})
