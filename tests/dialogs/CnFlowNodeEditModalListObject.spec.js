/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A configForm field can declare `list` (a list of names) or `object` (a
 * keyed structure).
 *
 * Without a declaration an UNSET key fell back to a text box, so a trigger's
 * `changedFields` or `ignoreWritesFrom` could only be filled in the JSON pane:
 * a typed string was refused by the engine, which wants a list.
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

jest.mock('@nextcloud/router', () => ({ generateUrl: (u) => u }))

const FORM = [
	{ key: 'changedFields', label: 'Changed fields', type: 'list', help: 'Start only when one of these changed.' },
	{ key: 'scope', label: 'Scope', type: 'object', help: 'One property and one value.' },
]

/**
 * Mount the edit dialog over one object-trigger node.
 *
 * @param {object} config The node's stored config.
 * @return {object} The wrapper.
 */
function mountEditor(config = {}) {
	const store = useFlowStore()
	store.nodeCatalog = [{ id: 'openregister.trigger.object', displayName: 'Object changed', configForm: FORM }]
	store.flow = { name: 'x', nodes: [{ id: 'n1', type: 'openregister.trigger.object', config }], edges: [] }
	store.editingNodeId = 'n1'

	return mount(CnFlowNodeEditModal, {
		global: {
			stubs: {
				NcDialog: { template: '<div class="dialog"><slot /><slot name="actions" /></div>' },
				NcButton: { template: '<button><slot /></button>' },
				NcSelect: {
					name: 'NcSelect',
					template: '<div class="nc-select-stub" />',
					props: ['modelValue', 'options', 'inputLabel', 'placeholder', 'multiple', 'taggable'],
				},
				NcCheckboxRadioSwitch: true,
				NcTextArea: true,
				NcTextField: true,
			},
			mocks: { t: (app, s) => s },
		},
	})
}

describe('CnFlowNodeEditModal list and object fields', () => {
	it('draws an unset list field as a taggable multi-select, not a text box', async () => {
		const wrapper = mountEditor()
		await wrapper.vm.$nextTick()

		expect(wrapper.vm.widgetFor('changedFields')).toBe('list')
		const select = wrapper.find('[data-testid="flow-node-list-changedFields"]')
		expect(select.exists()).toBe(true)
		const component = wrapper.findComponent({ name: 'NcSelect' })
		expect(component.props('multiple')).toBe(true)
		expect(component.props('taggable')).toBe(true)
		expect(component.props('modelValue')).toEqual([])
		expect(wrapper.find('[data-testid="flow-node-help-changedFields"]').text()).toBe('Start only when one of these changed.')
	})

	it('stores the chips as a list of trimmed, distinct names', () => {
		const wrapper = mountEditor({ changedFields: ['status'] })
		const component = wrapper.findComponent({ name: 'NcSelect' })
		expect(component.props('modelValue')).toEqual(['status'])

		component.vm.$emit('update:modelValue', ['status', ' owner ', { label: 'title' }, 'status', ''])
		expect(wrapper.vm.draft.config.changedFields).toEqual(['status', 'owner', 'title'])
	})

	it('removes the key when the last chip goes, because an empty list is refused', () => {
		const wrapper = mountEditor({ changedFields: ['status'] })

		wrapper.findComponent({ name: 'NcSelect' }).vm.$emit('update:modelValue', [])
		expect('changedFields' in wrapper.vm.draft.config).toBe(false)
	})

	it('draws an unset object field as the JSON area and removes the key when emptied', () => {
		const wrapper = mountEditor({ scope: { property: 'type', value: 'bug' } })

		expect(wrapper.vm.widgetFor('scope')).toBe('json')
		wrapper.vm.setJsonKey('scope', '{"property": "type", "value": "task"}')
		expect(wrapper.vm.draft.config.scope).toEqual({ property: 'type', value: 'task' })

		wrapper.vm.setJsonKey('scope', '   ')
		expect('scope' in wrapper.vm.draft.config).toBe(false)
		expect(wrapper.vm.jsonErrors.scope).toBeUndefined()
	})
})
