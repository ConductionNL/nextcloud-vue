/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `layoutFrom` lays a layout served for the value one field holds over
 * `fieldOverrides` (served-form-layout): a form builder answers the order and
 * the sections of a case type's create form once the handler picks the type.
 */
const { mount } = require('@vue/test-utils')
const CnFormDialog = require('../../src/components/CnFormDialog/CnFormDialog.vue').default

const stubs = {
	NcDialog: { template: '<div><slot /><slot name="actions" /></div>' },
	NcButton: true,
	NcNoteCard: true,
	NcLoadingIcon: true,
	NcTextField: true,
	NcTextArea: true,
	NcSelect: true,
	NcCheckboxRadioSwitch: true,
}

const schema = {
	title: 'Case',
	properties: {
		caseType: { type: 'string', title: 'Case type', order: 1 },
		title: { type: 'string', title: 'Title', order: 2 },
		description: { type: 'string', title: 'Description', order: 3 },
		requester: { type: 'string', title: 'Requester', order: 4 },
	},
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

function mountDialog(layoutFrom, initialData = {}, registry = null) {
	return mount(CnFormDialog, {
		propsData: { schema, item: null, initialData, fieldOverrides: { description: { label: 'What it is about' } }, layoutFrom },
		provide: registry ? { cnRegistry: registry } : {},
		stubs,
	})
}

function order(wrapper) {
	return wrapper.findAll('[data-testid="cn-form-dialog-section"], [data-cn-field]').map((el) => el.attributes('data-cn-field') || el.text())
}

const SERVED = {
	requester: { order: -1000, section: 'Applicant' },
	title: { order: -999, section: 'The request' },
}

describe('CnFormDialog layoutFrom', () => {
	it('lays the served order and sections over the form once the field holds a value', async () => {
		const handler = jest.fn().mockResolvedValue(SERVED)
		const wrapper = mountDialog({ key: 'caseType', handler })
		await flush()
		expect(handler).not.toHaveBeenCalled()
		expect(order(wrapper)).toEqual(['caseType', 'title', 'description', 'requester'])

		wrapper.vm.formData = { ...wrapper.vm.formData, caseType: 'ct-1' }
		await flush()
		await wrapper.vm.$nextTick()
		expect(handler).toHaveBeenCalledWith('ct-1', expect.objectContaining({ caseType: 'ct-1' }))
		expect(order(wrapper)).toEqual(['Applicant', 'requester', 'The request', 'title', 'caseType', 'description'])
	})

	it('keeps what fieldOverrides says for a key the layout leaves alone', async () => {
		const wrapper = mountDialog({ key: 'caseType', handler: () => Promise.resolve(SERVED) }, { caseType: 'ct-1' })
		await flush()
		expect(wrapper.vm.effectiveFieldOverrides.description).toEqual({ label: 'What it is about' })
		expect(wrapper.vm.effectiveFieldOverrides.requester).toEqual(SERVED.requester)
	})

	it('resolves a registry handler by name', async () => {
		const handler = jest.fn().mockResolvedValue(SERVED)
		const wrapper = mountDialog({ key: 'caseType', handler: 'servedLayout' }, { caseType: 'ct-1' }, { servedLayout: { kind: 'handler', handler } })
		await flush()
		expect(handler).toHaveBeenCalledWith('ct-1', expect.any(Object))
		expect(order(wrapper)[0]).toBe('Applicant')
	})

	it('stays as fieldOverrides built it on a null answer, a failure or an unknown handler', async () => {
		const error = jest.spyOn(console, 'error').mockImplementation(() => {})
		for (const handler of [() => Promise.resolve(null), () => Promise.reject(new Error('down')), 'nobodyRegisteredThis']) {
			const wrapper = mountDialog({ key: 'caseType', handler }, { caseType: 'ct-1' })
			await flush()
			expect(order(wrapper)).toEqual(['caseType', 'title', 'description', 'requester'])
			expect(wrapper.findAll('[data-testid="cn-form-dialog-section"]')).toHaveLength(0)
		}
		error.mockRestore()
	})

	it('clears the layout when the value is cleared, and a slow earlier answer never replaces a later one', async () => {
		let releaseFirst
		const handler = jest.fn((value) => (value === 'slow'
			? new Promise((resolve) => { releaseFirst = () => resolve({ title: { order: -5, section: 'Slow' } }) })
			: Promise.resolve(SERVED)))
		const wrapper = mountDialog({ key: 'caseType', handler }, { caseType: 'slow' })
		await flush()
		wrapper.vm.formData = { ...wrapper.vm.formData, caseType: 'fast' }
		await flush()
		releaseFirst()
		await flush()
		await wrapper.vm.$nextTick()
		expect(order(wrapper)[0]).toBe('Applicant')

		wrapper.vm.formData = { ...wrapper.vm.formData, caseType: '' }
		await flush()
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.servedOverrides).toEqual({})
	})
})
