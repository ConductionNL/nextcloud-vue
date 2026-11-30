/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A quick action that writes into another app: checked against the reader's
 * rights before it writes, seeded from a looked-up record, and labelled with it.
 *
 * @spec openspec/changes/cross-app-quick-actions/specs/manifest-actions/spec.md#requirement-an-action-can-require-a-permission-before-it-writes
 * @spec openspec/changes/cross-app-quick-actions/specs/manifest-actions/spec.md#requirement-a-create-form-can-be-seeded-from-a-looked-up-record
 * @spec openspec/changes/cross-app-quick-actions/specs/manifest-actions/spec.md#requirement-an-action-label-can-name-the-looked-up-record
 */
jest.mock('../../src/utils/actionResolve.js', () => ({
	...jest.requireActual('../../src/utils/actionResolve.js'),
	resolveActionRecord: jest.fn(),
}))
jest.mock('../../src/utils/actionPermission.js', () => ({
	...jest.requireActual('../../src/utils/actionPermission.js'),
	checkActionPermission: jest.fn(),
}))
jest.mock('../../src/store/useObjectStore.js', () => ({
	useObjectStore: () => ({ objectTypeRegistry: {}, registerObjectType: jest.fn(), fetchSchema: jest.fn(async () => ({ properties: { case: { type: 'string' } } })) }),
}))
jest.mock('@nextcloud/dialogs', () => ({ __esModule: true, showSuccess: jest.fn(), showError: jest.fn() }))
jest.mock('@nextcloud/event-bus', () => ({ __esModule: true, emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))

const { mount } = require('@vue/test-utils')
const CnActionButtons = require('../../src/components/CnActionButtons/CnActionButtons.vue').default
const { showError } = require('@nextcloud/dialogs')
const { checkActionPermission } = require('../../src/utils/actionPermission.js')
const { resolveActionRecord } = require('../../src/utils/actionResolve.js')

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const stubs = {
	NcButton: {
		name: 'NcButton',
		props: ['disabled', 'variant', 'href', 'target'],
		emits: ['click'],
		template: '<component :is="href ? \'a\' : \'button\'" :disabled="disabled" :href="href" v-bind="$attrs" @click="$emit(\'click\', $event)"><slot /></component>',
	},
	CnIcon: true,
	CnConfirmDialog: true,
	CnFormDialog: true,
	CnAdvancedFormDialog: true,
	CnRunNodeDialog: true,
}

const note = {
	id: 'note',
	label: 'Note on case {resolved.reference}',
	type: 'open-form',
	register: 'cases',
	schema: 'note',
	resolve: { register: 'cases', schema: 'case', filter: { client: '@object.client' }, unresolved: 'hide' },
	props: { case: '@resolved.id' },
	requires: true,
	requiresReason: 'You may not add notes to cases.',
}

async function mountButtons(actions) {
	const wrapper = mount(CnActionButtons, {
		propsData: { actions },
		provide: { cnTranslate: (s) => (s === 'Note on case {resolved.reference}' ? 'Notitie op zaak {resolved.reference}' : s) },
		stubs,
	})
	await flush()
	await flush()
	return wrapper
}

describe('CnActionButtons quick actions into another app', () => {
	beforeEach(() => {
		resolveActionRecord.mockReset()
		checkActionPermission.mockReset()
		showError.mockReset()
	})

	it('labels the action with the looked-up record after translating it', async () => {
		resolveActionRecord.mockResolvedValue({ id: 'c-1', reference: 'HR-2026-0388' })
		checkActionPermission.mockResolvedValue(true)
		const wrapper = await mountButtons([note])
		const button = wrapper.find('[data-testid="cn-action-note"]')
		expect(button.text()).toBe('Notitie op zaak HR-2026-0388')
		expect(button.attributes('disabled')).toBeUndefined()
		expect(checkActionPermission).toHaveBeenCalledWith(expect.objectContaining({ register: 'cases', schema: 'note', action: 'create' }), { force: false })
	})

	it('disables the action with the reason when the reader may not create there', async () => {
		resolveActionRecord.mockResolvedValue({ id: 'c-1', reference: 'HR-2026-0388' })
		checkActionPermission.mockResolvedValue(false)
		const wrapper = await mountButtons([note])
		const button = wrapper.find('[data-testid="cn-action-note"]')
		expect(button.attributes('disabled')).toBeDefined()
		expect(button.attributes('title')).toBe('You may not add notes to cases.')
	})

	it('hides the action with whenDenied hide', async () => {
		resolveActionRecord.mockResolvedValue({ id: 'c-1' })
		checkActionPermission.mockResolvedValue(false)
		const wrapper = await mountButtons([{ ...note, requires: { whenDenied: 'hide' } }])
		expect(wrapper.find('[data-testid="cn-action-note"]').exists()).toBe(false)
	})

	it('asks again on a press and opens nothing when the right was withdrawn', async () => {
		resolveActionRecord.mockResolvedValue({ id: 'c-1', reference: 'HR-2026-0388' })
		checkActionPermission.mockResolvedValueOnce(true).mockResolvedValue(false)
		const wrapper = await mountButtons([note])
		await wrapper.find('[data-testid="cn-action-note"]').trigger('click')
		await flush()
		expect(checkActionPermission).toHaveBeenLastCalledWith(expect.anything(), { force: true })
		expect(showError).toHaveBeenCalledWith('You may not add notes to cases.')
		expect(wrapper.vm.formEntry).toBeNull()
	})

	it('seeds the form from the record looked up when it opens', async () => {
		resolveActionRecord.mockResolvedValueOnce({ id: 'c-1', reference: 'HR-2026-0388' }).mockResolvedValue({ id: 'c-2', reference: 'HR-2026-0393' })
		checkActionPermission.mockResolvedValue(true)
		const wrapper = await mountButtons([note])
		await wrapper.find('[data-testid="cn-action-note"]').trigger('click')
		await flush()
		await flush()
		expect(wrapper.vm.formEntry && wrapper.vm.formEntry.id).toBe('note')
		expect(wrapper.vm.formInitialValues).toEqual({ case: 'c-2' })
	})

	it('resolves tokens in the required register and schema, and refuses while one has no value', async () => {
		checkActionPermission.mockResolvedValue(true)
		const action = { id: 'case-note', label: 'Note on the case', type: 'api-call', url: '/x', requires: { register: '@config.caseRegister', schema: '@config.caseSchema', action: 'update' } }
		const wrapper = mount(CnActionButtons, {
			propsData: { actions: [action] },
			provide: { cnAppConfig: { caseRegister: 'cases', caseSchema: 'case' } },
			stubs,
		})
		await flush()
		await flush()
		expect(checkActionPermission).toHaveBeenCalledWith(expect.objectContaining({ register: 'cases', schema: 'case', action: 'update' }), { force: false })
		expect(wrapper.find('[data-testid="cn-action-case-note"]').attributes('disabled')).toBeUndefined()
	})

	it('refuses while a required register token has no value', async () => {
		checkActionPermission.mockResolvedValue(true)
		const action = { id: 'case-note', label: 'Note on the case', type: 'api-call', url: '/x', requires: { register: '@config.caseRegister', schema: 'case' } }
		const wrapper = await mountButtons([action])
		expect(checkActionPermission).not.toHaveBeenCalled()
		expect(wrapper.find('[data-testid="cn-action-case-note"]').attributes('disabled')).toBeDefined()
	})
})
