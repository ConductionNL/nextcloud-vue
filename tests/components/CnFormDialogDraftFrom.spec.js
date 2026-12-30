/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `draftFrom` offers a draft kept elsewhere for the value one field holds
 * (served-form-draft): a form builder keeps the half-filled answers a person
 * left for a case type, and the create form offers them once that type is picked.
 */
const { mount } = require('@vue/test-utils')
const CnFormDialog = require('../../src/components/CnFormDialog/CnFormDialog.vue').default

const stubs = {
	NcDialog: { template: '<div><slot /><slot name="actions" /></div>' },
	NcButton: { template: '<button v-bind="$attrs" @click="$emit(\'click\')"><slot /></button>' },
	NcNoteCard: { template: '<div v-bind="$attrs"><slot /></div>' },
	NcLoadingIcon: true,
	NcTextField: true,
	NcTextArea: true,
	NcSelect: true,
	NcCheckboxRadioSwitch: true,
}

const schema = {
	title: 'Case',
	properties: {
		caseType: { type: 'string', title: 'Case type' },
		title: { type: 'string', title: 'Title' },
		description: { type: 'string', title: 'Description' },
	},
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

function mountDialog(draftFrom, { initialData = {}, item = null, registry = null } = {}) {
	return mount(CnFormDialog, {
		propsData: { schema, item, initialData, draftFrom },
		provide: registry ? { cnRegistry: registry } : {},
		stubs,
	})
}

const offer = (wrapper) => wrapper.find('[data-testid="cn-form-dialog-draft-offer"]')

const DRAFT = { values: { title: 'Half-written', description: 'Left on Tuesday' }, updated: '2026-12-01T10:00:00Z' }

describe('CnFormDialog draftFrom', () => {
	it('offers the served draft once the field holds a value, and never applies it by itself', async () => {
		const handler = jest.fn().mockResolvedValue(DRAFT)
		const wrapper = mountDialog({ key: 'caseType', handler })
		await flush()
		expect(handler).not.toHaveBeenCalled()
		expect(offer(wrapper).exists()).toBe(false)

		wrapper.vm.formData = { ...wrapper.vm.formData, caseType: 'ct-1' }
		await flush()
		await wrapper.vm.$nextTick()
		expect(handler).toHaveBeenCalledWith('ct-1', expect.objectContaining({ caseType: 'ct-1' }))
		expect(offer(wrapper).exists()).toBe(true)
		expect(wrapper.vm.formData.title).not.toBe('Half-written')
	})

	it('restores the served draft into the form on Restore', async () => {
		const wrapper = mountDialog({ key: 'caseType', handler: () => Promise.resolve(DRAFT) }, { initialData: { caseType: 'ct-1' } })
		await flush()
		await wrapper.vm.$nextTick()
		await wrapper.find('[data-testid="cn-form-dialog-draft-restore"]').trigger('click')
		expect(wrapper.vm.formData).toEqual(expect.objectContaining({ caseType: 'ct-1', title: 'Half-written', description: 'Left on Tuesday' }))
		expect(offer(wrapper).exists()).toBe(false)
	})

	it('only hides the served draft on Discard', async () => {
		const wrapper = mountDialog({ key: 'caseType', handler: () => Promise.resolve(DRAFT) }, { initialData: { caseType: 'ct-1' } })
		await flush()
		await wrapper.vm.$nextTick()
		await wrapper.find('[data-testid="cn-form-dialog-draft-discard"]').trigger('click')
		expect(offer(wrapper).exists()).toBe(false)
		expect(wrapper.vm.formData.title).not.toBe('Half-written')
	})

	it('resolves a registry handler by name', async () => {
		const handler = jest.fn().mockResolvedValue(DRAFT)
		const wrapper = mountDialog({ key: 'caseType', handler: 'servedDraft' }, { initialData: { caseType: 'ct-1' }, registry: { servedDraft: { kind: 'handler', handler } } })
		await flush()
		expect(handler).toHaveBeenCalledWith('ct-1', expect.any(Object))
		expect(wrapper.vm.servedDraftOffer).not.toBeNull()
	})

	it('offers nothing for a null answer, empty values or a failed call', async () => {
		const spy = jest.spyOn(console, 'error').mockImplementation(() => {})
		for (const handler of [() => Promise.resolve(null), () => Promise.resolve({ values: {} }), () => Promise.reject(new Error('down'))]) {
			const wrapper = mountDialog({ key: 'caseType', handler }, { initialData: { caseType: 'ct-1' } })
			await flush()
			expect(wrapper.vm.servedDraftOffer).toBeNull()
		}
		spy.mockRestore()
	})

	it('never lets a slower answer for an earlier value replace a later choice', async () => {
		let releaseFirst
		const handler = jest.fn((value) => value === 'ct-1'
			? new Promise((resolve) => { releaseFirst = () => resolve(DRAFT) })
			: Promise.resolve(null))
		const wrapper = mountDialog({ key: 'caseType', handler }, { initialData: { caseType: 'ct-1' } })
		await flush()
		wrapper.vm.formData = { ...wrapper.vm.formData, caseType: 'ct-2' }
		await flush()
		releaseFirst()
		await flush()
		expect(wrapper.vm.servedDraftOffer).toBeNull()
	})

	it('asks nothing when editing a record', async () => {
		const handler = jest.fn().mockResolvedValue(DRAFT)
		mountDialog({ key: 'caseType', handler }, { item: { id: 'c-1', caseType: 'ct-1', title: 'Existing' } })
		await flush()
		expect(handler).not.toHaveBeenCalled()
	})
})
