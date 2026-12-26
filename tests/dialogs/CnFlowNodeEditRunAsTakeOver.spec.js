/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * "Take over declaration" in the flow editor: the server moves the runAs
 * declaration to the signed-in user, or drops it when that user is the runAs
 * account, and the editor shows the new state.
 */

import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import CnFlowNodeEditModal from '../../src/dialogs/CnFlowNodeEditModal.vue'
import { useFlowStore } from '../../src/composables/useFlowStore.js'

let mockUid = 'ruben'

// The editor's user picker calls the global `t` Nextcloud provides.
global.t = (app, s, vars) => (vars ? Object.keys(vars).reduce((out, k) => out.replace(`{${k}}`, vars[k]), s) : s)

jest.mock('@nextcloud/auth', () => ({ getCurrentUser: () => ({ uid: mockUid }) }))

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: {
		get: jest.fn(() => Promise.resolve({ data: { ocs: { data: [] } } })),
		post: jest.fn(() => Promise.resolve({ data: {} })),
		put: jest.fn(() => Promise.resolve({ data: {} })),
		delete: jest.fn(() => Promise.resolve({ data: {} })),
	},
}))

jest.mock('@nextcloud/router', () => ({ generateUrl: (u) => `/index.php${u}`, generateOcsUrl: (u) => `/ocs/v2.php/${u}` }))

/**
 * Mount the editor over a saved flow's schedule trigger run as admin, declared by temp.
 *
 * @return {Promise<object>} The wrapper.
 */
async function mountTrigger() {
	const store = useFlowStore()
	store.nodeCatalog = [
		{ id: 'openregister.trigger-schedule', configKeys: ['cron', 'runAs'] },
	]
	store.flow = {
		id: 'flow-1',
		uuid: 'flow-1',
		name: 'Nightly',
		nodes: [{ id: 'trigger', type: 'openregister.trigger-schedule', name: 'Every night', config: { cron: '0 3 * * *', runAs: 'admin', runAsDeclaredBy: 'temp' } }],
		edges: [],
	}
	store.editingNodeId = 'trigger'

	const wrapper = mount(CnFlowNodeEditModal, {
		global: {
			stubs: {
				NcDialog: { template: '<div class="dialog"><slot /><slot name="actions" /></div>' },
				NcSelect: { props: ['modelValue', 'options'], template: '<div class="nc-select"></div>' },
				NcTextField: true,
				NcTextArea: true,
				NcCheckboxRadioSwitch: true,
				NcButton: { template: '<button v-bind="$attrs"><slot /></button>' },
				CnCronField: true,
			},
			mocks: { t: (app, s, vars) => (vars ? Object.keys(vars).reduce((out, k) => out.replace(`{${k}}`, vars[k]), s) : s) },
		},
	})

	await wrapper.vm.$nextTick()
	await Promise.resolve()
	await wrapper.vm.$nextTick()

	return wrapper
}

/**
 * Let the take-over request and the re-render settle.
 *
 * @param {object} wrapper The wrapper.
 * @return {Promise<void>}
 */
async function settle(wrapper) {
	for (let i = 0; i < 4; i++) {
		await Promise.resolve()
		await wrapper.vm.$nextTick()
	}
}

describe('taking over the runAs declaration in the editor', () => {
	beforeEach(() => {
		axios.post.mockReset()
	})

	it('moves the declaration to a user with a grant and shows it', async () => {
		mockUid = 'ruben'
		axios.post.mockResolvedValueOnce({ data: { results: [{ flow: 'flow-1', status: 'ok', reason: null, detail: null }] } })
		const wrapper = await mountTrigger()

		await wrapper.find('[data-testid="flow-node-runas-takeover"]').trigger('click')
		await settle(wrapper)

		expect(axios.post).toHaveBeenCalledWith('/index.php/apps/openregister/api/flows/redeclare', { flows: ['flow-1'] })
		expect(wrapper.find('[data-testid="flow-node-runas-declarer"]').text()).toContain('ruben')
		expect(useFlowStore().flow.nodes[0].config.runAsDeclaredBy).toBe('ruben')
		expect(wrapper.find('[data-testid="flow-node-runas-takeover"]').exists()).toBe(false)
	})

	it('drops the declaration when the runAs user takes it over', async () => {
		mockUid = 'admin'
		axios.post.mockResolvedValueOnce({ data: { results: [{ flow: 'flow-1', status: 'ok', reason: null, detail: null }] } })
		const wrapper = await mountTrigger()

		await wrapper.find('[data-testid="flow-node-runas-takeover"]').trigger('click')
		await settle(wrapper)

		expect(wrapper.find('[data-testid="flow-node-runas-declarer"]').exists()).toBe(false)
		expect(useFlowStore().flow.nodes[0].config).not.toHaveProperty('runAsDeclaredBy')
		expect(wrapper.find('[data-testid="flow-node-runas-takeover-result"]').exists()).toBe(true)
	})

	it('🔴 keeps the old declarer and says why when the server refuses', async () => {
		mockUid = 'mallory'
		axios.post.mockResolvedValueOnce({ data: { results: [{ flow: 'flow-1', status: 'refused', reason: 'no-grant', detail: 'mallory holds no grant to act as admin.' }] } })
		const wrapper = await mountTrigger()

		await wrapper.find('[data-testid="flow-node-runas-takeover"]').trigger('click')
		await settle(wrapper)

		expect(wrapper.find('[data-testid="flow-node-runas-declarer"]').text()).toContain('temp')
		expect(wrapper.find('[data-testid="flow-node-runas-takeover-result"]').text()).toContain('mallory holds no grant')
	})
})
