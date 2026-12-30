/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The step form and its JSON pane are one document (OpenRegister change
 * flow-node-config-forms, "Editor round-trip"): a value written in the form
 * shows in the JSON, a value written in the JSON fills the form, a key the
 * form does not cover survives a form edit, and malformed JSON is refused at
 * the pane naming the parse error.
 */
import { mount } from '@vue/test-utils'
import CnFlowNodeEditModal from '../../src/dialogs/CnFlowNodeEditModal.vue'
import { useFlowStore } from '../../src/composables/useFlowStore.js'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(() => Promise.resolve({ data: { results: [] } })) },
}))
jest.mock('@nextcloud/router', () => ({ generateUrl: (u) => u, generateOcsUrl: (u) => `/ocs/v2.php/${u}` }))

const catalog = [{
	type: 'openregister.wait',
	label: 'Wait',
	configForm: [{ key: 'duration', label: 'Duration', type: 'text' }],
}]

/**
 * Mount the dialog over one wait step with a key the form does not declare.
 *
 * @return {object} The wrapper and the store.
 */
function mountModal() {
	const store = useFlowStore()
	store.nodeCatalog = catalog
	store.flow = {
		name: 'x',
		nodes: [{ id: 'n1', type: 'openregister.wait', config: { duration: 'PT1H', note: { keep: true } } }],
		edges: [],
	}
	store.editingNodeId = 'n1'
	const wrapper = mount(CnFlowNodeEditModal, {
		global: {
			stubs: {
				NcDialog: { template: '<div><slot /><slot name="actions" /></div>' },
				NcTextArea: { props: ['modelValue', 'helperText'], template: '<textarea :value="modelValue" />' },
				NcTextField: { props: ['modelValue'], template: '<input :value="modelValue" />' },
			},
		},
	})
	return { wrapper, store }
}

describe('CnFlowNodeEditModal form and JSON round trip', () => {
	it('shows a value written in the form in the JSON pane', () => {
		const { wrapper } = mountModal()
		wrapper.vm.setKey('duration', 'PT2H')
		expect(JSON.parse(wrapper.vm.advancedJson).duration).toBe('PT2H')
	})

	it('fills the form from a value written in the JSON pane', () => {
		const { wrapper } = mountModal()
		wrapper.vm.onAdvancedInput(JSON.stringify({ duration: 'P1D', note: { keep: true } }))
		expect(wrapper.vm.advancedError).toBeNull()
		expect(wrapper.vm.draft.config.duration).toBe('P1D')
	})

	it('keeps a key the form does not cover through a form edit', () => {
		const { wrapper, store } = mountModal()
		wrapper.vm.setKey('duration', 'PT3H')
		wrapper.vm.done()
		expect(store.flow.nodes[0].config).toEqual({ duration: 'PT3H', note: { keep: true } })
	})

	it('refuses malformed JSON at the pane, naming the parse error', () => {
		const { wrapper } = mountModal()
		let parseError = ''
		try {
			JSON.parse('{ "duration": ')
		} catch (error) {
			parseError = error.message
		}

		wrapper.vm.onAdvancedInput('{ "duration": ')

		expect(wrapper.vm.advancedError).toContain(parseError)
		expect(wrapper.vm.hasErrors).toBe(true)
		expect(wrapper.vm.draft.config.duration).toBe('PT1H')
	})
})
