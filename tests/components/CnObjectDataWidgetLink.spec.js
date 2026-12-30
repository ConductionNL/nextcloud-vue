/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A field override `widget: 'link'` draws the value as a link that opens in a
 * new tab, and the cell is not an inline text editor (dossiq's 'Handled
 * elsewhere' block: 'Link to the work' showed as an editable text cell).
 *
 * @spec openspec/specs/object-data-widget/spec.md#requirement-a-field-can-show-its-value-as-a-link
 */

import { mount } from '@vue/test-utils'
import CnObjectDataWidget from '@/components/CnObjectDataWidget/CnObjectDataWidget.vue'

const schema = {
	properties: {
		externalApplication: { type: 'string', title: 'Application' },
		externalUrl: { type: 'string', format: 'uri', title: 'Link to the work' },
	},
}

const stubs = {
	CnWidgetWrapper: { template: '<div><slot /></div>' },
	CnObjectMetadataModal: true,
	NcButton: true,
	NcSelect: true,
	NcTextField: true,
	NcCheckboxRadioSwitch: true,
	NcLoadingIcon: true,
	NcActions: true,
	NcActionButton: true,
}

/**
 * @param {object} overrides The field overrides.
 * @param {object} objectData The object.
 * @return {object} The wrapper.
 */
function mountWidget(overrides, objectData = { externalApplication: 'Squit', externalUrl: 'https://squit.example.org/zaak/42' }) {
	return mount(CnObjectDataWidget, {
		propsData: { schema, objectData, overrides, editable: true },
		stubs,
	})
}

describe('CnObjectDataWidget: a value as a link', () => {
	it('draws the value as a link that opens in a new tab', () => {
		const wrapper = mountWidget({ externalUrl: { widget: 'link' } })
		const link = wrapper.find('[data-testid="cn-object-data-link-externalUrl"]')
		expect(link.exists()).toBe(true)
		expect(link.element.tagName).toBe('A')
		expect(link.attributes('href')).toBe('https://squit.example.org/zaak/42')
		expect(link.attributes('target')).toBe('_blank')
		expect(link.attributes('rel')).toBe('noopener noreferrer')
		// The shown text is the formatted value (a url without its scheme).
		expect(link.text()).toBe('squit.example.org/zaak/42')
	})

	it('is not an inline text editor', () => {
		const wrapper = mountWidget({ externalUrl: { widget: 'link' } })
		const cell = wrapper.find('[data-testid="cn-object-data-link-externalUrl"]').element.closest('.cn-object-data-widget__value')
		expect(cell.classList.contains('cn-object-data-widget__value--editable')).toBe(false)
		expect(cell.getAttribute('role')).toBe(null)
	})

	it('draws no link for a value that is not a web address', () => {
		const wrapper = mountWidget({ externalUrl: { widget: 'link' } }, { externalApplication: 'Squit', externalUrl: 'javascript:alert(1)' })
		expect(wrapper.find('[data-testid="cn-object-data-link-externalUrl"]').exists()).toBe(false)
	})

	it('keeps a uri field without the override as an editable text cell', () => {
		const wrapper = mountWidget({})
		expect(wrapper.find('[data-testid="cn-object-data-link-externalUrl"]').exists()).toBe(false)
		expect(wrapper.findAll('.cn-object-data-widget__value--editable').length).toBeGreaterThan(0)
	})
})
