/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Which items a step acts on.
 *
 * OpenRegister lets any step carry `condition` + `conditionMode` beside its
 * `onError` (openregister#14528, integriq#1969): `skip` passes the other items
 * on unchanged, `drop` removes them. The step form offers the choice on every
 * step and writes both keys on the node, never into its config.
 */
import { mount } from '@vue/test-utils'
import CnFlowNodeEditModal from '../../src/dialogs/CnFlowNodeEditModal.vue'
import { useFlowStore } from '../../src/composables/useFlowStore.js'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: {
		get: jest.fn(() => Promise.resolve({ data: { results: [] } })),
		post: jest.fn(() => Promise.resolve({ data: {} })),
		put: jest.fn(() => Promise.resolve({ data: {} })),
		delete: jest.fn(() => Promise.resolve({ data: {} })),
	},
}))
jest.mock('@nextcloud/router', () => ({ generateUrl: (u) => u, generateOcsUrl: (u) => `/ocs/v2.php/${u}` }))

const NEW_ONLY = { '==': [{ var: 'json.status' }, 'new'] }

const stubs = {
	NcDialog: { template: '<div class="dialog"><slot /><slot name="actions" /></div>' },
	NcButton: { template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot /></button>', props: ['disabled'] },
	NcSelect: true,
	NcCheckboxRadioSwitch: {
		template: '<label><input :type="type === \'radio\' ? \'radio\' : \'checkbox\'" :value="value" :checked="type === \'radio\' ? modelValue === value : modelValue" @change="$emit(\'update:model-value\', type === \'radio\' ? value : $event.target.checked)"><slot /></label>',
		props: ['modelValue', 'value', 'type', 'name'],
	},
	NcTextArea: {
		template: '<textarea :value="modelValue" :data-error="error ? \'yes\' : \'no\'" :data-help="helperText" @input="$emit(\'update:model-value\', $event.target.value)" />',
		props: ['modelValue', 'error', 'helperText', 'label'],
	},
	NcTextField: {
		template: '<input :value="modelValue" @input="$emit(\'update:model-value\', $event.target.value)" />',
		props: ['modelValue', 'label', 'helperText', 'placeholder'],
	},
}

/**
 * Mount the edit form on node `w`.
 *
 * @param {object} node Fields merged over node `w`.
 * @return {{wrapper: object, store: object}} The form and its store.
 */
function mountEditor(node = {}) {
	const store = useFlowStore()
	store.nodeCatalog = []
	store.flow = {
		name: 'x',
		nodes: [{ id: 'w', type: 'openregister.object-write', config: { register: 'r' }, ...node }],
		edges: [],
	}
	store.editingNodeId = 'w'
	const wrapper = mount(CnFlowNodeEditModal, { global: { stubs, mocks: { t: (app, s) => s } } })

	return { wrapper, store }
}

/**
 * The button with this text.
 *
 * @param {object} wrapper The mounted form.
 * @param {string} text The button text.
 * @return {object} The button.
 */
function button(wrapper, text) {
	return wrapper.findAll('button').find((b) => b.text() === text)
}

/**
 * The radio for one mode.
 *
 * @param {object} wrapper The mounted form.
 * @param {string} mode '', 'skip' or 'drop'.
 * @return {object} The radio input.
 */
function radio(wrapper, mode) {
	return wrapper.findAll('[data-testid="flow-node-condition"] input[type="radio"]').find((r) => r.element.value === mode)
}

describe('which items a step acts on', () => {
	it('offers every item by default and writes nothing on Done', async () => {
		const { wrapper, store } = mountEditor()

		expect(wrapper.find('[data-testid="flow-node-condition"]').text()).toContain('Which items')
		expect(radio(wrapper, '').element.checked).toBe(true)
		expect(wrapper.find('[data-testid="flow-node-condition-text"]').exists()).toBe(false)

		await button(wrapper, 'Done').trigger('click')

		const node = store.nodes.find((n) => n.id === 'w')
		expect('condition' in node).toBe(false)
		expect('conditionMode' in node).toBe(false)
	})

	it('writes condition and conditionMode on the step, not in its config', async () => {
		const { wrapper, store } = mountEditor()

		await radio(wrapper, 'drop').trigger('change')
		await wrapper.find('[data-testid="flow-node-condition-text"]').setValue(JSON.stringify(NEW_ONLY))
		await button(wrapper, 'Done').trigger('click')

		const node = store.nodes.find((n) => n.id === 'w')
		expect(node.condition).toEqual(NEW_ONLY)
		expect(node.conditionMode).toBe('drop')
		expect(node.config).toEqual({ register: 'r' })
	})

	it('shows a stored condition and removes it when every item is chosen again', async () => {
		const { wrapper, store } = mountEditor({ condition: NEW_ONLY, conditionMode: 'skip' })

		expect(radio(wrapper, 'skip').element.checked).toBe(true)
		expect(JSON.parse(wrapper.find('[data-testid="flow-node-condition-text"]').element.value)).toEqual(NEW_ONLY)

		await radio(wrapper, '').trigger('change')
		await button(wrapper, 'Done').trigger('click')

		const node = store.nodes.find((n) => n.id === 'w')
		expect('condition' in node).toBe(false)
		expect('conditionMode' in node).toBe(false)
	})

	it.each([
		['', 'Write the condition the items must meet.'],
		['{"==": [', 'The condition is not valid JSON.'],
		['["status"]', 'The condition must be an expression object, not a list or a single value.'],
		['true', 'The condition must be an expression object, not a list or a single value.'],
	])('refuses %p and keeps Done disabled', async (text, message) => {
		const { wrapper } = mountEditor()

		await radio(wrapper, 'skip').trigger('change')
		const area = wrapper.find('[data-testid="flow-node-condition-text"]')
		await area.setValue(text)

		expect(area.attributes('data-error')).toBe('yes')
		expect(area.attributes('data-help')).toBe(message)
		expect(button(wrapper, 'Done').attributes('disabled')).toBeDefined()
	})
})
