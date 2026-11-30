/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * A disabled Save says why: the footer names the required fields that are
 * still empty and takes the person to the first one. A case-type form with
 * required fields below the fold of the dialog otherwise reads as a Save that
 * does nothing (dossiq Edit case on a seeded Woo case, PERF-HANDOFF 25 Nov).
 */

import { mount } from '@vue/test-utils'
import CnFormDialog from '@/components/CnFormDialog/CnFormDialog.vue'
import { useObjectStore } from '@/store/useObjectStore.js'

jest.mock('@/store/useObjectStore.js', () => ({
	__esModule: true,
	useObjectStore: jest.fn(),
}))

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const stubs = {
	NcDialog: { template: '<div><slot /><slot name="actions" /></div>' },
	NcButton: { props: ['disabled'], template: '<button class="nc-button" :disabled="disabled"><slot /></button>' },
	NcNoteCard: true,
	NcLoadingIcon: true,
	NcTextField: { template: '<input class="nc-text-field" />' },
	NcSelect: true,
	NcCheckboxRadioSwitch: true,
	CnResourceSelect: true,
	CnFieldHelper: true,
	CnJsonViewer: true,
}

const schema = {
	title: 'Case',
	required: ['subject', 'requesterName'],
	properties: {
		title: { type: 'string', title: 'Title' },
		subject: { type: 'string', title: 'Subject' },
		requesterName: { type: 'string', title: 'Requester name' },
	},
}

function mountForm(propsData = {}) {
	useObjectStore.mockReturnValue({
		fetchCollectionForOptions: jest.fn(() => Promise.resolve([])),
		createObjectTypeSlug: (register, slug) => `${register}/${slug}`,
		registerObjectType: jest.fn(),
		objectTypeRegistry: {},
		fetchObject: jest.fn(() => Promise.resolve(null)),
	})
	return mount(CnFormDialog, {
		propsData: { schema, item: { id: 'c1', title: 'Woo request' }, register: 'dossiq', ...propsData },
		stubs,
		attachTo: document.body,
	})
}

const hint = (wrapper) => wrapper.find('[data-testid="cn-form-dialog-missing-required"]')

describe('CnFormDialog names the empty required fields beside a disabled Save', () => {
	afterEach(() => {
		document.body.innerHTML = ''
	})

	it('lists every empty required field, in form order, while Save is disabled', async () => {
		const wrapper = mountForm()
		await flush()

		const formOrder = wrapper.vm.visibleFields.map((f) => f.key).filter((k) => k !== 'title')
		expect(wrapper.vm.missingRequiredFields.map((f) => f.key)).toEqual(formOrder)
		expect(formOrder.sort()).toEqual(['requesterName', 'subject'])
		const labels = wrapper.vm.missingRequiredFields.map((f) => f.label).join(', ')
		expect(hint(wrapper).text()).toBe('Fill in: ' + labels)
		expect(labels).toContain('Subject')
		expect(labels).toContain('Requester name')
		expect(wrapper.vm.requiredFieldsFilled).toBe(false)
	})

	it('drops a field from the line once it is filled, and goes away when none is left', async () => {
		const wrapper = mountForm()
		await flush()

		wrapper.vm.formData = { ...wrapper.vm.formData, subject: 'Documents about the park' }
		await flush()
		expect(hint(wrapper).text()).toBe('Fill in: Requester name')

		wrapper.vm.formData = { ...wrapper.vm.formData, requesterName: 'Esra Demir' }
		await flush()
		expect(hint(wrapper).exists()).toBe(false)
		expect(wrapper.vm.requiredFieldsFilled).toBe(true)
	})

	it('treats an empty list as empty, like the Save gate does', async () => {
		const wrapper = mountForm({ schema: { ...schema, required: ['tags'], properties: { tags: { type: 'array', title: 'Tags', items: { type: 'string' } } } } })
		await flush()
		wrapper.vm.formData = { ...wrapper.vm.formData, tags: [] }
		await flush()
		expect(hint(wrapper).text()).toBe('Fill in: Tags')
	})

	it('scrolls the first empty field into view and focuses its control on click', async () => {
		const wrapper = mountForm()
		await flush()

		const first = wrapper.vm.missingRequiredFields[0].key
		const target = document.querySelector(`[data-cn-field="${first}"]`)
		expect(target).not.toBeNull()
		target.scrollIntoView = jest.fn()
		const control = target.querySelector('input')
		expect(control).not.toBeNull()

		await hint(wrapper).trigger('click')
		await flush()

		expect(target.scrollIntoView).toHaveBeenCalledTimes(1)
		expect(document.activeElement).toBe(control)
	})

	it('opens a folded section before taking the person to its field', async () => {
		const wrapper = mountForm({ fieldOverrides: { subject: { section: 'Request' }, requesterName: { section: 'Request' } } })
		await flush()
		wrapper.vm.foldedSections = ['Request']
		await flush()
		const first = wrapper.vm.missingRequiredFields[0].key
		expect(document.querySelector(`[data-cn-field="${first}"]`)).toBeNull()

		await hint(wrapper).trigger('click')
		await flush()

		expect(wrapper.vm.foldedSections).toEqual([])
		expect(document.querySelector(`[data-cn-field="${first}"]`)).not.toBeNull()
	})

	it('shows nothing when every required field is filled', async () => {
		const wrapper = mountForm({ item: { id: 'c1', subject: 'Park', requesterName: 'Esra Demir' } })
		await flush()
		expect(hint(wrapper).exists()).toBe(false)
	})
})
