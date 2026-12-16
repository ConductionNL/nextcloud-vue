/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnPeopleWidgetForm presence switches: Show presence sets `showFields.status`,
 * Show how many are present sets `presenceSummary`; stored summary wording and
 * placement travel through untouched.
 *
 * @spec openspec/specs/people-presence/spec.md
 */
import { mount } from '@vue/test-utils'
import CnPeopleWidgetForm from '@/components/CnPeopleWidgetForm/CnPeopleWidgetForm.vue'
import { NcCheckboxRadioSwitchStub, NcTextFieldStub } from '../helpers/ncFieldStubs.js'

jest.mock('@nextcloud/l10n', () => ({
	translate: (app, text, vars = {}) => text.replace(/\{(\w+)\}/g, (_, key) => (key in vars ? String(vars[key]) : `{${key}}`)),
}))

const stubs = {
	NcTextField: NcTextFieldStub,
	NcCheckboxRadioSwitch: NcCheckboxRadioSwitchStub,
	NcSelect: {
		name: 'NcSelect',
		props: ['modelValue', 'options', 'inputLabel'],
		emits: ['update:modelValue'],
		template: '<div class="nc-select" />',
	},
}

/**
 * Mount the form.
 *
 * @param {object} [props] the props.
 * @return {object} the wrapper.
 */
function mountForm(props = {}) {
	return mount(CnPeopleWidgetForm, { props, global: { stubs } })
}

describe('CnPeopleWidgetForm presence switches', () => {
	it('starts with both off', () => {
		const wrapper = mountForm()
		expect(wrapper.find('[data-testid="cn-people-form-show-status"]').element.checked).toBe(false)
		expect(wrapper.find('[data-testid="cn-people-form-presence-summary"]').element.checked).toBe(false)
		expect(wrapper.text()).toContain('Show presence')
		expect(wrapper.text()).toContain('Show how many are present')
	})

	it('Show presence sets showFields.status and keeps the other fields', async () => {
		const wrapper = mountForm()
		await wrapper.find('[data-testid="cn-people-form-show-status"]').setValue(true)
		const content = wrapper.emitted('update:content').at(-1)[0]
		expect(content.showFields.status).toBe(true)
		expect(content.showFields.role).toBe(true)
		expect(content.presenceSummary).toBe(false)

		await wrapper.find('[data-testid="cn-people-form-show-status"]').setValue(false)
		expect(wrapper.emitted('update:content').at(-1)[0].showFields.status).toBe(false)
	})

	it('Show how many are present sets presenceSummary', async () => {
		const wrapper = mountForm()
		await wrapper.find('[data-testid="cn-people-form-presence-summary"]').setValue(true)
		expect(wrapper.emitted('update:content').at(-1)[0].presenceSummary).toBe(true)
		expect(wrapper.vm.validate()).toEqual([])
	})

	it('reads a stored placement and keeps its wording and placement', async () => {
		const wrapper = mountForm({
			editingWidget: {
				content: {
					showFields: { status: true, email: false },
					presenceSummary: true,
					presenceSummaryText: '{present} van {total} binnen',
					presenceSummaryPlacement: 'header',
				},
			},
		})
		expect(wrapper.find('[data-testid="cn-people-form-show-status"]').element.checked).toBe(true)
		expect(wrapper.find('[data-testid="cn-people-form-presence-summary"]').element.checked).toBe(true)

		await wrapper.find('input[type="checkbox"]').setValue(false)
		const content = wrapper.emitted('update:content').at(-1)[0]
		expect(content.showFields).toMatchObject({ status: true, email: false })
		expect(content.presenceSummaryText).toBe('{present} van {total} binnen')
		expect(content.presenceSummaryPlacement).toBe('header')
	})

	it('adds no wording or placement keys a placement never had', async () => {
		const wrapper = mountForm()
		await wrapper.find('[data-testid="cn-people-form-presence-summary"]').setValue(true)
		const content = wrapper.emitted('update:content').at(-1)[0]
		expect('presenceSummaryText' in content).toBe(false)
		expect('presenceSummaryPlacement' in content).toBe(false)
	})
})
