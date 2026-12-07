/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * A new-item form that opens BEFORE its schema has arrived must still open
 * with its defaults once the schema lands.
 *
 * CnIndexPage mounts the dialog the moment Add is pressed. On a page reached
 * through the app's own navigation the schema can still be loading, so the
 * dialog's `item` watcher seeds `formData` from zero fields. Seen live in
 * pipelinq's New segment (about one open in six): Audience, declared with
 * `default: 'contact'`, stayed empty and the footer read "Fill in: Audience".
 */

import { mount } from '@vue/test-utils'
import CnFormDialog from '@/components/CnFormDialog/CnFormDialog.vue'

const stubs = {
	NcDialog: { template: '<div><slot /><slot name="actions" /></div>' },
	NcButton: { template: '<button @click="$attrs.onClick && $attrs.onClick()"><slot /></button>' },
	NcNoteCard: true,
	NcLoadingIcon: true,
	NcTextField: true,
	NcSelect: true,
	NcCheckboxRadioSwitch: true,
}

const schema = {
	title: 'Segment',
	properties: {
		name: { type: 'string', title: 'Name' },
		entityType: { type: 'string', title: 'Audience', enum: ['contact', 'customer'], default: 'contact' },
	},
	required: ['name', 'entityType'],
}

describe('CnFormDialog — the schema arrives after the form is open', () => {
	it('POSITIVE CONTROL: a schema present at mount opens with its defaults', () => {
		const wrapper = mount(CnFormDialog, { propsData: { schema, item: null }, stubs })
		expect(wrapper.vm.formData.entityType).toBe('contact')
	})

	it('seeds the defaults when the schema lands after the form opened', async () => {
		const wrapper = mount(CnFormDialog, { propsData: { schema: null, item: null }, stubs })
		expect(wrapper.vm.formData.entityType).toBeUndefined()

		await wrapper.setProps({ schema })
		await wrapper.vm.$nextTick()

		expect(wrapper.vm.formData.entityType).toBe('contact')
		expect(wrapper.vm.formData.name).toBeNull()
	})

	it('leaves a form that already had fields alone when more arrive', async () => {
		const first = { title: 'Segment', properties: { name: { type: 'string', title: 'Name' } } }
		const wrapper = mount(CnFormDialog, { propsData: { schema: first, item: null }, stubs })
		wrapper.vm.updateField('name', 'Typed')
		await wrapper.vm.$nextTick()

		await wrapper.setProps({ schema })
		await wrapper.vm.$nextTick()

		expect(wrapper.vm.formData.name).toBe('Typed')
		expect(wrapper.vm.formData.entityType).toBeUndefined()
	})

	it('never re-seeds an edit form', async () => {
		const record = { id: 'a1', name: 'Stored', entityType: 'customer' }
		const wrapper = mount(CnFormDialog, { propsData: { schema: null, item: record }, stubs })

		await wrapper.setProps({ schema })
		await wrapper.vm.$nextTick()

		expect(wrapper.vm.formData.entityType).toBe('customer')
		expect(wrapper.vm.formData.name).toBe('Stored')
	})
})
