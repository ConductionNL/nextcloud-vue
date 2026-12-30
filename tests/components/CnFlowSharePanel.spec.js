import { getCurrentUser } from '@nextcloud/auth'
import axios from '@nextcloud/axios'
/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The flow share panel (board openregister/OrFlowSharePanel) against
 * OpenRegister's `GET|PUT /api/flows/{id}/shares` and `credentialIdentity`.
 *
 * @spec openspec/changes/shared-credentials-and-flows/tasks.md (openregister) 10.2
 */
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import CnFlowSharePanel, { initialsOf, shareBody } from '../../src/components/CnFlowDetail/CnFlowSharePanel.vue'
import { searchUserAndGroupSharees } from '../../src/utils/searchGroupSharees.js'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: {
		get: jest.fn(),
		post: jest.fn(() => Promise.resolve({ data: {} })),
		put: jest.fn(),
		delete: jest.fn(() => Promise.resolve({ data: {} })),
	},
}))

jest.mock('@nextcloud/router', () => ({ generateUrl: (u) => u, generateOcsUrl: (u) => u }))

jest.mock('@nextcloud/auth', () => ({ getCurrentUser: jest.fn() }))

jest.mock('../../src/utils/searchGroupSharees.js', () => ({
	searchUserAndGroupSharees: jest.fn(() => Promise.resolve([])),
}))

const SHARES_URL = '/apps/openregister/api/flows/flow-1/shares'

/**
 * Mount the panel over a flow owned by `owner`, signed in as `uid`.
 *
 * @param {object} options The flow and the session.
 * @return {Promise<object>} The wrapper and the store.
 */
async function mountPanel({ uid = 'anja', owner = 'anja', credentialIdentity = null, id = 'flow-1' } = {}) {
	setActivePinia(createPinia())
	getCurrentUser.mockReturnValue(uid ? { uid } : null)

	const wrapper = mount(CnFlowSharePanel, {
		global: {
			stubs: {
				NcButton: {
					template: '<button :disabled="disabled" :aria-label="ariaLabel" @click="$emit(\'click\')"><slot /><slot name="icon" /></button>',
					props: ['disabled', 'ariaLabel', 'variant'],
					emits: ['click'],
				},
				NcSelect: {
					template: '<div class="nc-select-stub" />',
					props: ['modelValue', 'options'],
					emits: ['update:modelValue', 'search'],
				},
				Delete: true,
				Lock: true,
				InformationOutline: true,
			},
		},
	})
	// The store the component holds (the test setup installs its own pinia).
	const store = wrapper.vm.store
	store.flow = { ...store.flow, id, owner, credentialIdentity, name: 'Weekrapport' }
	await flushPromises()
	return { wrapper, store }
}

beforeEach(() => {
	axios.get.mockReset()
	axios.put.mockReset()
	searchUserAndGroupSharees.mockClear()
})

describe('shareBody', () => {
	it('keeps type, id and permission, once per principal, and reads an unknown permission as view', () => {
		expect(shareBody([
			{ type: 'user', id: 'bram', permission: 'read', extra: 1 },
			{ type: 'user', id: 'bram', permission: 'run' },
			{ type: 'group', id: 'finance', permission: 'edit' },
		])).toEqual([
			{ type: 'user', id: 'bram', permission: 'read' },
			{ type: 'group', id: 'finance', permission: 'read' },
		])
		expect(shareBody(null)).toEqual([])
	})

	it('makes initials of the first two words', () => {
		expect(initialsOf('Lars de Koning')).toBe('LD')
		expect(initialsOf('')).toBe('')
	})
})

describe('CnFlowSharePanel', () => {
	it('asks an unsaved flow to be saved first and reads nothing', async () => {
		const { wrapper } = await mountPanel({ id: null })
		expect(wrapper.text()).toContain('Save the flow first')
		expect(axios.get).not.toHaveBeenCalled()
	})

	it('lists the owner and the shares the server answered, with what each may do', async () => {
		axios.get.mockResolvedValue({ data: { owner: 'anja', sharedWith: [{ type: 'user', id: 'bram', permission: 'read' }, { type: 'group', id: 'finance', permission: 'run' }] } })
		const { wrapper } = await mountPanel()

		expect(axios.get).toHaveBeenCalledWith(SHARES_URL)
		const rows = wrapper.findAll('[data-testid="flow-share-row"]')
		expect(rows).toHaveLength(2)
		expect(rows[0].text()).toContain('bram')
		expect(rows[0].text()).toContain('Person')
		expect(rows[1].text()).toContain('Group')
		expect(rows[1].find('select').element.value).toBe('run')
		expect(wrapper.text()).toContain('Owner, can share and delete')
	})

	it('offers view and use only, never edit, because a share never grants edit', async () => {
		axios.get.mockResolvedValue({ data: { sharedWith: [] } })
		const { wrapper } = await mountPanel()
		const values = wrapper.findAll('[data-testid="flow-share-add-permission"] option').map((o) => o.element.value)
		expect(values).toEqual(['read', 'run'])
	})

	it('adds a person by replacing the whole list and draws the server answer', async () => {
		axios.get.mockResolvedValue({ data: { sharedWith: [{ type: 'group', id: 'finance', permission: 'run' }] } })
		axios.put.mockResolvedValue({ data: { sharedWith: [{ type: 'group', id: 'finance', permission: 'run' }, { type: 'user', id: 'bram', permission: 'read' }] } })
		const { wrapper } = await mountPanel()

		wrapper.vm.candidate = { type: 'user', id: 'bram', label: 'Bram de Vries' }
		wrapper.vm.candidatePermission = 'read'
		await wrapper.vm.$nextTick()
		await wrapper.find('[data-testid="flow-share-add"]').trigger('click')
		await flushPromises()

		expect(axios.put).toHaveBeenCalledWith(SHARES_URL, { sharedWith: [
			{ type: 'group', id: 'finance', permission: 'run' },
			{ type: 'user', id: 'bram', permission: 'read' },
		] })
		const rows = wrapper.findAll('[data-testid="flow-share-row"]')
		expect(rows).toHaveLength(2)
		expect(rows[1].text()).toContain('Bram de Vries')
		expect(wrapper.vm.candidate).toBeNull()
	})

	it('changes a permission and removes a share through the same PUT', async () => {
		axios.get.mockResolvedValue({ data: { sharedWith: [{ type: 'user', id: 'bram', permission: 'read' }, { type: 'user', id: 'carla', permission: 'run' }] } })
		axios.put.mockImplementation((url, body) => Promise.resolve({ data: { sharedWith: body.sharedWith } }))
		const { wrapper } = await mountPanel()

		const select = wrapper.findAll('[data-testid="flow-share-row-permission"]')[0]
		select.element.value = 'run'
		await select.trigger('change')
		await flushPromises()
		expect(axios.put).toHaveBeenLastCalledWith(SHARES_URL, { sharedWith: [
			{ type: 'user', id: 'bram', permission: 'run' },
			{ type: 'user', id: 'carla', permission: 'run' },
		] })

		await wrapper.findAll('[data-testid="flow-share-remove"]')[1].trigger('click')
		await flushPromises()
		expect(axios.put).toHaveBeenLastCalledWith(SHARES_URL, { sharedWith: [{ type: 'user', id: 'bram', permission: 'run' }] })
		expect(wrapper.findAll('[data-testid="flow-share-row"]')).toHaveLength(1)
	})

	it('keeps the list and says why when the server refuses it', async () => {
		axios.get.mockResolvedValue({ data: { sharedWith: [{ type: 'user', id: 'bram', permission: 'read' }] } })
		axios.put.mockRejectedValue({ response: { status: 400, data: { error: 'Share entry 0: permission must be "read" or "run".' } } })
		const { wrapper } = await mountPanel()

		await wrapper.find('[data-testid="flow-share-remove"]').trigger('click')
		await flushPromises()
		expect(wrapper.find('[data-testid="flow-share-error"]').text()).toContain('permission must be')
		expect(wrapper.findAll('[data-testid="flow-share-row"]')).toHaveLength(1)
	})

	it('leaves out the owner and principals already on the list from the search', async () => {
		axios.get.mockResolvedValue({ data: { sharedWith: [{ type: 'group', id: 'finance', permission: 'run' }] } })
		searchUserAndGroupSharees.mockResolvedValue([
			{ id: 'anja', kind: 'user', label: 'Anja' },
			{ id: 'finance', kind: 'group', label: 'Finance' },
			{ id: 'bram', kind: 'user', label: 'Bram' },
		])
		const { wrapper } = await mountPanel()
		await wrapper.vm.onSearch('a')
		expect(wrapper.vm.candidateOptions).toEqual([{ type: 'user', id: 'bram', label: 'Bram' }])
	})

	it('lets the owner choose the key, which travels with the flow save', async () => {
		axios.get.mockResolvedValue({ data: { sharedWith: [] } })
		const { wrapper, store } = await mountPanel()

		expect(wrapper.find('[data-testid="flow-share-identity-runner"]').element.checked).toBe(true)
		await wrapper.find('[data-testid="flow-share-identity-owner"]').trigger('change')
		expect(store.flow.credentialIdentity).toBe('owner')
		expect(store.dirty).toBe(true)
		expect(axios.put).not.toHaveBeenCalled()
	})

	it('shows an administrator the list but not the key choice', async () => {
		axios.get.mockResolvedValue({ data: { sharedWith: [] } })
		const { wrapper } = await mountPanel({ uid: 'admin', owner: 'anja', credentialIdentity: 'owner' })

		expect(wrapper.find('[data-testid="flow-share-add"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="flow-share-identity-owner"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="flow-share-identity-locked"]').text()).toBe('This flow runs with the key of anja. Only the owner can change that.')
	})

	it('shows a recipient the locked key line and no list when the server answers 403', async () => {
		axios.get.mockRejectedValue({ response: { status: 403, data: {} } })
		const { wrapper, store } = await mountPanel({ uid: 'bram', owner: 'anja' })

		expect(wrapper.find('[data-testid="flow-share-list"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="flow-share-error"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="flow-share-identity-locked"]').text()).toContain('whoever starts it. Only anja can change that.')
		wrapper.vm.setIdentity('owner')
		expect(store.flow.credentialIdentity).toBeNull()
	})

	it('says so when the list cannot be read for another reason', async () => {
		axios.get.mockRejectedValue({ response: { status: 500 } })
		const { wrapper } = await mountPanel()
		expect(wrapper.find('[data-testid="flow-share-error"]').text()).toContain('Could not load')
	})
})
