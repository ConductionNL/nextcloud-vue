/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Credential sharing in the credential pane: the owner's share panel against
 * OpenRegister's `GET|PUT /api/credentials/{id}/shares`, and the "Shared with
 * you" list from `GET /api/credentials/shared-with-me`.
 *
 * @spec openspec/changes/shared-credentials-and-flows/tasks.md (openregister) 10.1
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount, shallowMount } from '@vue/test-utils'
import CnCredentials from '../../src/components/CnCredentials/CnCredentials.vue'
import CnCredentialSharePanel, { credentialShareBody } from '../../src/components/CnCredentials/CnCredentialSharePanel.vue'
import { searchUserAndGroupSharees } from '../../src/utils/searchGroupSharees.js'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}))

jest.mock('@nextcloud/router', () => ({ generateUrl: (u) => u, generateOcsUrl: (u) => u }))

jest.mock('@nextcloud/auth', () => ({ getCurrentUser: jest.fn(() => ({ uid: 'anja' })) }))

jest.mock('../../src/utils/searchGroupSharees.js', () => ({
	searchUserAndGroupSharees: jest.fn(() => Promise.resolve([])),
}))

const SHARES_URL = '/apps/openregister/api/credentials/cred-1/shares'

const stubs = {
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
}

async function mountPanel() {
	const wrapper = mount(CnCredentialSharePanel, {
		propsData: { credentialId: 'cred-1', ownerId: 'anja' },
		global: { stubs },
		stubs,
	})
	await flushPromises()
	return wrapper
}

beforeEach(() => {
	axios.get.mockReset()
	axios.put.mockReset()
	searchUserAndGroupSharees.mockClear()
})

describe('credentialShareBody', () => {
	it('writes every entry as use, once per principal, users and groups only', () => {
		expect(credentialShareBody([
			{ type: 'user', id: 'bram', permission: null, extra: 1 },
			{ type: 'user', id: 'bram' },
			{ type: 'group', id: 'finance', permission: 'read' },
			{ type: 'app', id: 'x' },
			{ type: 'user', id: '  ' },
		])).toEqual([
			{ type: 'user', id: 'bram', permission: 'use' },
			{ type: 'group', id: 'finance', permission: 'use' },
		])
		expect(credentialShareBody(null)).toEqual([])
	})
})

describe('CnCredentialSharePanel', () => {
	it('lists who the server says the credential is shared with', async () => {
		axios.get.mockResolvedValue({ data: { sharedWith: [{ type: 'user', id: 'bram', permission: 'use' }, { type: 'group', id: 'finance', permission: null }] } })
		const wrapper = await mountPanel()

		expect(axios.get).toHaveBeenCalledWith(SHARES_URL)
		const rows = wrapper.findAll('[data-testid="credential-share-row"]')
		expect(rows).toHaveLength(2)
		expect(rows.at(0).text()).toContain('bram')
		expect(rows.at(0).text()).toContain('Person')
		expect(rows.at(1).text()).toContain('Group')
	})

	it('says so when nobody has it yet', async () => {
		axios.get.mockResolvedValue({ data: { sharedWith: [] } })
		const wrapper = await mountPanel()
		expect(wrapper.find('[data-testid="credential-share-empty"]').exists()).toBe(true)
	})

	it('adds a person by replacing the whole list with use, and draws the server answer', async () => {
		axios.get.mockResolvedValue({ data: { sharedWith: [{ type: 'group', id: 'finance', permission: 'use' }] } })
		axios.put.mockImplementation((url, body) => Promise.resolve({ data: { sharedWith: body.sharedWith } }))
		const wrapper = await mountPanel()

		wrapper.vm.candidate = { type: 'user', id: 'bram', label: 'Bram de Vries' }
		await wrapper.vm.$nextTick()
		await wrapper.find('[data-testid="credential-share-add"]').trigger('click')
		await flushPromises()

		expect(axios.put).toHaveBeenCalledWith(SHARES_URL, { sharedWith: [
			{ type: 'group', id: 'finance', permission: 'use' },
			{ type: 'user', id: 'bram', permission: 'use' },
		] })
		const rows = wrapper.findAll('[data-testid="credential-share-row"]')
		expect(rows).toHaveLength(2)
		expect(rows.at(1).text()).toContain('Bram de Vries')
		expect(wrapper.vm.candidate).toBeNull()
	})

	it('removes a share through the same PUT', async () => {
		axios.get.mockResolvedValue({ data: { sharedWith: [{ type: 'user', id: 'bram' }, { type: 'user', id: 'carla' }] } })
		axios.put.mockImplementation((url, body) => Promise.resolve({ data: { sharedWith: body.sharedWith } }))
		const wrapper = await mountPanel()

		await wrapper.findAll('[data-testid="credential-share-remove"]').at(0).trigger('click')
		await flushPromises()
		expect(axios.put).toHaveBeenLastCalledWith(SHARES_URL, { sharedWith: [{ type: 'user', id: 'carla', permission: 'use' }] })
		expect(wrapper.findAll('[data-testid="credential-share-row"]')).toHaveLength(1)
	})

	it('keeps the list and shows the server message when it refuses', async () => {
		axios.get.mockResolvedValue({ data: { sharedWith: [{ type: 'user', id: 'bram' }] } })
		axios.put.mockRejectedValue({ response: { status: 400, data: { message: 'Every share entry needs a type of user or group and a non-blank id' } } })
		const wrapper = await mountPanel()

		await wrapper.find('[data-testid="credential-share-remove"]').trigger('click')
		await flushPromises()
		expect(wrapper.find('[data-testid="credential-share-error"]').text()).toContain('Every share entry')
		expect(wrapper.findAll('[data-testid="credential-share-row"]')).toHaveLength(1)
	})

	it('offers no add control when the list cannot be read', async () => {
		axios.get.mockRejectedValue({ response: { status: 404 } })
		const wrapper = await mountPanel()
		expect(wrapper.find('[data-testid="credential-share-add"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="credential-share-error"]').exists()).toBe(true)
	})

	it('leaves the owner and principals already on the list out of the search', async () => {
		axios.get.mockResolvedValue({ data: { sharedWith: [{ type: 'group', id: 'finance' }] } })
		searchUserAndGroupSharees.mockResolvedValue([
			{ id: 'anja', kind: 'user', label: 'Anja' },
			{ id: 'finance', kind: 'group', label: 'Finance' },
			{ id: 'bram', kind: 'user', label: 'Bram' },
		])
		const wrapper = await mountPanel()
		await wrapper.vm.onSearch('a')
		expect(wrapper.vm.candidateOptions).toEqual([{ type: 'user', id: 'bram', label: 'Bram' }])
	})
})

describe('CnCredentials sharing', () => {
	function routeGets(shared) {
		axios.get.mockImplementation((url) => {
			if (url === '/apps/openregister/api/credentials/shared-with-me') {
				return shared instanceof Error ? Promise.reject(shared) : Promise.resolve({ data: { results: shared } })
			}
			if (url === '/apps/openregister/api/credentials') {
				return Promise.resolve({ data: { results: [{ id: 'cred-1', name: 'My GitHub', provider: 'github', allowedApps: ['buildiq'] }] } })
			}
			return Promise.resolve({ data: { results: [] } })
		})
	}

	beforeEach(() => {
		global.window.OC = { appswebroots: {} }
	})

	it('lists credentials others shared with you, naming the owner', async () => {
		routeGets([{ id: 'cred-9', name: 'Team GitLab', provider: 'gitlab', allowedApps: ['buildiq'], '@self': { owner: 'bram' } }])
		const wrapper = shallowMount(CnCredentials, { propsData: { appId: 'buildiq', appName: 'Buildiq' } })
		await flushPromises()

		const section = wrapper.find('[data-testid="credentials-shared-with-me"]')
		expect(section.exists()).toBe(true)
		expect(section.text()).toContain('Team GitLab')
		expect(section.text()).toContain('GitLab, shared by bram')
		expect(section.text()).toContain('Apps that may use it: buildiq')
	})

	it('draws no shared section when nothing is shared or the endpoint is missing', async () => {
		routeGets(new Error('404'))
		const wrapper = shallowMount(CnCredentials, { propsData: { appId: 'buildiq', appName: 'Buildiq' } })
		await flushPromises()
		expect(wrapper.find('[data-testid="credentials-shared-with-me"]').exists()).toBe(false)
	})

	it('does not ask for shared credentials in the organisation scope', async () => {
		routeGets([{ id: 'cred-9', name: 'Team GitLab', provider: 'gitlab' }])
		const wrapper = shallowMount(CnCredentials, { propsData: { scope: 'organisation' } })
		await flushPromises()
		expect(axios.get).not.toHaveBeenCalledWith('/apps/openregister/api/credentials/shared-with-me')
		expect(wrapper.find('[data-testid="credentials-shared-with-me"]').exists()).toBe(false)
	})

	it('opens the share panel of your own credential from its Share button', async () => {
		routeGets([])
		const wrapper = shallowMount(CnCredentials, { propsData: { appId: 'buildiq', appName: 'Buildiq' } })
		await flushPromises()

		expect(wrapper.findComponent(CnCredentialSharePanel).exists()).toBe(false)
		wrapper.vm.credentials[0].sharing = true
		await wrapper.vm.$nextTick()
		const panel = wrapper.findComponent(CnCredentialSharePanel)
		expect(panel.exists()).toBe(true)
		expect(panel.props('credentialId')).toBe('cred-1')
		expect(panel.props('ownerId')).toBe('anja')
	})
})
