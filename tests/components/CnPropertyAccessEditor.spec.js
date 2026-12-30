/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnPropertyAccessEditor: who may see and who may change one field.
 *
 * @spec openspec/changes/modelling-field-access-editor/specs/row-field-level-security/spec.md
 */
import { mount } from '@vue/test-utils'
import CnPropertyAccessEditor, { creatorGroups, lockedCreatorGroups } from '../../src/components/CnPropertyAccessEditor/CnPropertyAccessEditor.vue'

const GROUPS = [{ id: 'payroll', name: 'Payroll' }, { id: 'hr', displayname: 'HR' }, { id: 'admin', name: 'admin' }]

/**
 * @param {object} props Props.
 * @return {import('@vue/test-utils').VueWrapper} The editor.
 */
function mountEditor(props = {}) {
	return mount(CnPropertyAccessEditor, { props: { groups: GROUPS, ...props } })
}

/**
 * The switch of one group and action.
 *
 * @param {import('@vue/test-utils').VueWrapper} wrapper The editor.
 * @param {string} action `read` or `update`.
 * @param {string} group The group id.
 * @return {import('@vue/test-utils').VueWrapper} The switch.
 */
function toggle(wrapper, action, group) {
	return wrapper.findAllComponents({ name: 'NcCheckboxRadioSwitch' })
		.find((sw) => sw.attributes('data-testid') === `cn-property-access-${action}-${group}`)
}

describe('CnPropertyAccessEditor table', () => {
	it('lists everyone and signed-in users on top, then the groups by name, without admin', () => {
		const wrapper = mountEditor()
		const rows = wrapper.findAll('tbody tr').map((row) => row.attributes('data-testid'))
		expect(rows).toEqual([
			'cn-property-access-row-public',
			'cn-property-access-row-authenticated',
			'cn-property-access-row-hr',
			'cn-property-access-row-payroll',
		])
	})

	it('writes the block the handler reads when an HR administrator hides the salary field', async () => {
		const wrapper = mountEditor()
		toggle(wrapper, 'read', 'hr').vm.$emit('update:modelValue', true)
		const afterRead = wrapper.emitted('update:modelValue')[0][0]
		expect(afterRead).toEqual({ read: [{ group: 'hr' }] })

		await wrapper.setProps({ modelValue: afterRead })
		toggle(wrapper, 'update', 'hr').vm.$emit('update:modelValue', true)
		expect(wrapper.emitted('update:modelValue')[1][0]).toEqual({ read: [{ group: 'hr' }], update: [{ group: 'hr' }] })
	})

	it('shows ticked groups, string rules included', () => {
		const wrapper = mountEditor({ modelValue: { read: ['hr', { group: 'payroll' }] } })
		expect(toggle(wrapper, 'read', 'hr').vm.$attrs.modelValue).toBe(true)
		expect(toggle(wrapper, 'read', 'payroll').vm.$attrs.modelValue).toBe(true)
		expect(toggle(wrapper, 'update', 'hr').vm.$attrs.modelValue).toBe(false)
	})

	it('emits null when the last rule goes, so the property has no authorization block', () => {
		const wrapper = mountEditor({ modelValue: { read: [{ group: 'hr' }] } })
		toggle(wrapper, 'read', 'hr').vm.$emit('update:modelValue', false)
		expect(wrapper.emitted('update:modelValue')[0][0]).toBeNull()
	})

	it('keeps a rule with a condition, shows it read-only and never drops it', () => {
		const conditional = { group: 'public', match: { _organisation: '$organisation' } }
		const wrapper = mountEditor({ modelValue: { read: [conditional], create: ['hr'] } })

		const note = wrapper.find('[data-testid="cn-property-access-conditional"]')
		expect(note.exists()).toBe(true)
		expect(note.text()).toContain('edited as JSON')
		expect(note.text()).toContain('_organisation')
		// The conditional rule is not shown as a plain tick.
		expect(toggle(wrapper, 'read', 'public').vm.$attrs.modelValue).toBe(false)

		toggle(wrapper, 'read', 'public').vm.$emit('update:modelValue', true)
		expect(wrapper.emitted('update:modelValue')[0][0]).toEqual({ read: [conditional, { group: 'public' }], create: ['hr'] })

		toggle(wrapper, 'read', 'public').vm.$emit('update:modelValue', false)
		expect(wrapper.emitted('update:modelValue')[1][0]).toEqual({ read: [conditional], create: ['hr'] })
	})

	it('can be shown without being changed', () => {
		const wrapper = mountEditor({ disabled: true })
		expect(toggle(wrapper, 'read', 'hr').vm.$attrs.disabled).toBe(true)
	})
})

describe('CnPropertyAccessEditor required-field warning', () => {
	const schemaAuthorization = { create: ['intake', { group: 'teamleiders' }], read: ['authenticated'] }

	it('warns that intake cannot save a new object when it may create but not change a required field', () => {
		const wrapper = mountEditor({
			groups: [{ id: 'intake', name: 'Intake' }, { id: 'teamleiders', name: 'Teamleiders' }],
			required: true,
			schemaAuthorization,
			modelValue: { update: [{ group: 'teamleiders' }] },
		})
		const warning = wrapper.find('[data-testid="cn-property-access-required-warning"]')
		expect(warning.exists()).toBe(true)
		expect(warning.text()).toContain('Intake')
		expect(warning.text()).not.toContain('Teamleiders')
	})

	it('says nothing for a field that is not required', () => {
		const wrapper = mountEditor({ required: false, schemaAuthorization, modelValue: { update: [{ group: 'teamleiders' }] } })
		expect(wrapper.find('[data-testid="cn-property-access-required-warning"]').exists()).toBe(false)
	})

	it('says nothing while Change has no rule, or every creator may change it', () => {
		expect(lockedCreatorGroups({ read: ['hr'] }, schemaAuthorization)).toEqual([])
		expect(lockedCreatorGroups({ update: ['intake', 'teamleiders'] }, schemaAuthorization)).toEqual([])
		expect(lockedCreatorGroups({ update: ['authenticated'] }, schemaAuthorization)).toEqual([])
		expect(lockedCreatorGroups({ update: ['public'] }, schemaAuthorization)).toEqual([])
	})

	it('reads every signed-in user as a creator when the schema names no create rule', () => {
		expect(creatorGroups(null)).toEqual(['authenticated'])
		expect(lockedCreatorGroups({ update: ['hr'] }, null)).toEqual(['authenticated'])
	})

	it('counts a conditional update rule as letting its group in', () => {
		expect(lockedCreatorGroups({ update: [{ group: 'intake', match: { status: 'open' } }] }, { create: ['intake'] })).toEqual([])
	})
})
