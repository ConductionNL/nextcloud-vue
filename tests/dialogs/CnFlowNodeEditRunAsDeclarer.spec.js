/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Who declared the identity a schedule trigger runs as. OpenRegister writes
 * `runAsDeclaredBy` when the flow is saved, so the editor shows it under the
 * `runAs` picker and never offers it as a field of its own.
 */

import { mount } from '@vue/test-utils'
import CnFlowNodeEditModal from '../../src/dialogs/CnFlowNodeEditModal.vue'
import { useFlowStore } from '../../src/composables/useFlowStore.js'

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
 * Mount the editor over a schedule trigger whose config is given.
 *
 * @param {object} config The trigger's stored configuration.
 * @return {Promise<object>} The wrapper.
 */
async function mountTrigger(config) {
	const store = useFlowStore()
	store.nodeCatalog = [
		{ id: 'openregister.trigger-schedule', configKeys: ['cron', 'runAs'] },
	]
	store.flow = {
		name: 'x',
		nodes: [{ id: 'trigger', type: 'openregister.trigger-schedule', name: 'Every night', config }],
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
				NcButton: true,
				CnCronField: true,
			},
			mocks: { t: (app, s, vars) => (vars ? s.replace('{user}', vars.user).replace('{declarer}', vars.declarer) : s) },
		},
	})

	await wrapper.vm.$nextTick()
	await Promise.resolve()
	await wrapper.vm.$nextTick()

	return wrapper
}

describe('the runAs declarer', () => {
	it('shows who declared the identity the trigger runs as', async () => {
		const wrapper = await mountTrigger({ cron: '0 3 * * *', runAs: 'admin', runAsDeclaredBy: 'temp' })

		const line = wrapper.find('[data-testid="flow-node-runas-declarer"]')
		expect(line.exists()).toBe(true)
		expect(line.text()).toContain('admin')
		expect(line.text()).toContain('temp')
	})

	it('🔴 never offers runAsDeclaredBy as a field the author can edit', async () => {
		const wrapper = await mountTrigger({ cron: '0 3 * * *', runAs: 'admin', runAsDeclaredBy: 'temp' })

		expect(wrapper.vm.formKeys).toEqual(['cron', 'runAs'])
	})

	it('shows no line when the server recorded no declarer', async () => {
		const wrapper = await mountTrigger({ cron: '0 3 * * *', runAs: 'admin' })

		expect(wrapper.find('[data-testid="flow-node-runas-declarer"]').exists()).toBe(false)
	})
})
