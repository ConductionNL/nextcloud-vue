/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Parallel paths and waits in the flow editor.
 *
 * A step two or more paths lead into either waits for all of them
 * (`join: true`) or goes on with the first. The edit form offers the choice
 * only where it means something, and the canvas draws a joined step so it
 * reads differently from a merging one. The await-signal step is an ordinary
 * catalogue entry: the picker offers it and its form saves its signal key.
 *
 * @spec openspec/changes/flow-designer-parallel-paths-and-waits/tasks.md
 */
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import CnFlowDetail from '../../src/components/CnFlowDetail/CnFlowDetail.vue'
import CnFlowNodeEditModal from '../../src/dialogs/CnFlowNodeEditModal.vue'
import CnFlowStepPickerModal from '../../src/dialogs/CnFlowStepPickerModal.vue'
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

const AWAIT_SIGNAL = {
	id: 'openregister.await-signal',
	displayName: 'Wait for a signal',
	category: 'human',
	kind: 'receiveTask',
	configForm: [
		{ key: 'signal', label: 'Signal key', type: 'string' },
		{ key: 'routes', label: 'Routes it can continue on', type: 'json' },
	],
}

const stubs = {
	NcDialog: { template: '<div class="dialog"><slot /><slot name="actions" /></div>' },
	NcButton: { template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot /></button>', props: ['disabled'] },
	NcSelect: true,
	NcCheckboxRadioSwitch: {
		template: '<label><input type="checkbox" :checked="modelValue" @change="$emit(\'update:model-value\', $event.target.checked)"><slot /></label>',
		props: ['modelValue'],
	},
	NcTextArea: {
		template: '<textarea :value="modelValue" @input="$emit(\'update:model-value\', $event.target.value)" />',
		props: ['modelValue', 'error', 'helperText', 'label'],
	},
	NcTextField: {
		template: '<input :value="modelValue" :data-label="label" @input="$emit(\'update:model-value\', $event.target.value)" />',
		props: ['modelValue', 'label', 'helperText', 'placeholder'],
	},
}

/**
 * Mount the edit form on node `m`, with the given edges.
 *
 * @param {Array<object>} edges The flow's edges.
 * @param {object} node Fields merged over node `m`.
 * @param {Array<object>} catalog The node catalogue.
 * @return {{wrapper: object, store: object}} The form and its store.
 */
function mountEditor(edges, node = {}, catalog = []) {
	const store = useFlowStore()
	store.nodeCatalog = catalog
	store.flow = {
		name: 'x',
		nodes: [
			{ id: 'a', type: 'openregister.set-fields', config: {} },
			{ id: 'b', type: 'openregister.set-fields', config: {} },
			{ id: 'm', type: 'openregister.merge', config: {}, ...node },
		],
		edges,
	}
	store.editingNodeId = 'm'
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

describe('the edit form of a step two paths lead into', () => {
	const twoIn = [{ from: 'a', to: 'm' }, { source: 'b', target: 'm' }]

	it('offers "Wait for all paths" and writes join: true on Done', async () => {
		const { wrapper, store } = mountEditor(twoIn)
		const toggle = wrapper.find('[data-testid="flow-node-join"] input')

		expect(wrapper.find('[data-testid="flow-node-join"]').text()).toContain('Wait for all paths')
		expect(toggle.element.checked).toBe(false)

		await toggle.setValue(true)
		await button(wrapper, 'Done').trigger('click')

		expect(store.nodes.find((n) => n.id === 'm').join).toBe(true)
	})

	it('removes join when the author turns it off', async () => {
		const { wrapper, store } = mountEditor(twoIn, { join: true })
		const toggle = wrapper.find('[data-testid="flow-node-join"] input')
		expect(toggle.element.checked).toBe(true)

		await toggle.setValue(false)
		await button(wrapper, 'Done').trigger('click')

		expect('join' in store.nodes.find((n) => n.id === 'm')).toBe(false)
	})

	it('does not offer the choice to a step one path leads into', () => {
		const { wrapper } = mountEditor([{ from: 'a', to: 'm' }])

		expect(wrapper.find('[data-testid="flow-node-join"]').exists()).toBe(false)
	})

	it('leaves join alone when Done is pressed without touching it', async () => {
		const { wrapper, store } = mountEditor(twoIn)
		const before = store.nodes
		await button(wrapper, 'Done').trigger('click')

		expect('join' in store.nodes.find((n) => n.id === 'm')).toBe(false)
		expect(store.nodes.find((n) => n.id === 'a')).toBe(before.find((n) => n.id === 'a'))
	})
})

describe('the canvas', () => {
	it('draws a joined step differently from a merging one', async () => {
		setActivePinia(createPinia())
		const { vm } = mount(CnFlowDetail, {
			global: { stubs: { CnGraphCanvas: true, NcEmptyContent: true, Sitemap: true }, mocks: { t: (app, s) => s } },
		})
		vm.store.flow = {
			id: 'f1',
			nodes: [{ id: 'j', type: 'openregister.merge', join: true }, { id: 'm', type: 'openregister.merge' }],
			edges: [],
		}
		await vm.$nextTick()
		const data = new Map(vm.canvasNodes.map((node) => [node.id, node.data]))

		expect(data.get('j').joined).toBe(true)
		expect(data.get('m').joined).toBe(false)
		expect(data.get('j').ariaLabel()).toContain('Waits for all paths')
		expect(data.get('m').ariaLabel()).not.toContain('Waits for all paths')
	})
})

describe('the await-signal step', () => {
	it('is offered by the step picker', async () => {
		const wrapper = mount(CnFlowStepPickerModal, {
			global: { stubs: { NcDialog: { template: '<div><slot /></div>' }, NcTextField: true, NcSelect: true }, mocks: { t: (app, s) => s } },
		})
		Object.assign(wrapper.vm.store, {
			flow: { id: 'f', name: 'F', nodes: [], edges: [] },
			nodeCatalog: [AWAIT_SIGNAL, { id: 'openregister.end', displayName: 'End', category: 'logic' }],
		})
		await wrapper.vm.$nextTick()

		const items = wrapper.findAll('[data-testid="flow-step-picker-item"]').map((el) => el.text())
		expect(items.some((text) => text.includes('Wait for a signal'))).toBe(true)
	})

	it('saves its signal key from the form', async () => {
		const store = useFlowStore()
		store.nodeCatalog = [AWAIT_SIGNAL]
		store.flow = { name: 'x', nodes: [{ id: 'w', type: 'openregister.await-signal', config: {} }], edges: [] }
		store.editingNodeId = 'w'
		const wrapper = mount(CnFlowNodeEditModal, { global: { stubs, mocks: { t: (app, s) => s } } })

		const signal = wrapper.findAll('input').find((el) => el.attributes('data-label') === 'Signal key')
		await signal.setValue('payment-received')
		await button(wrapper, 'Done').trigger('click')

		expect(store.nodes[0].config.signal).toBe('payment-received')
	})
})
