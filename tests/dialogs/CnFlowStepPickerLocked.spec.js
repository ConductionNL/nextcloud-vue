/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A step that needs a right the author does not hold is drawn LOCKED in the
 * step picker: still listed, naming the right to ask for, and not placeable.
 * The catalogue marks it (`locked: true`, `requiresRight`); OpenRegister's
 * FlowNodeRightsGuard::annotatePalette() writes both.
 *
 * @spec openspec/changes/flow-powerful-steps-need-a-right/specs/flow-engine/spec.md
 */
import { mount } from '@vue/test-utils'
import CnFlowStepPickerModal from '../../src/dialogs/CnFlowStepPickerModal.vue'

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

const CATALOGUE = [
	{ id: 'openregister.send-email', displayName: 'Send email', category: 'messaging', requiresRight: 'flow.node.send-email', locked: true },
	{ id: 'openregister.set-fields', displayName: 'Set fields', category: 'logic', requiresRight: null },
	{ id: 'other.locked-without-right', displayName: 'Mystery', category: 'other', locked: true },
]

/**
 * Mount the picker over the store the component holds.
 *
 * @return {Promise<object>} The wrapper.
 */
async function mountPicker() {
	const wrapper = mount(CnFlowStepPickerModal, {
		global: {
			stubs: { NcDialog: { template: '<div><slot /></div>' }, NcTextField: true, NcSelect: true },
			mocks: { t: (app, s) => s },
		},
	})
	Object.assign(wrapper.vm.store, {
		flow: { id: 'f', name: 'F', nodes: [], edges: [] },
		nodeCatalog: CATALOGUE,
	})
	await wrapper.vm.$nextTick()

	return wrapper
}

/**
 * The picker item of one step.
 *
 * @param {object} wrapper The picker.
 * @param {string} name The step's display name.
 * @return {object} The item.
 */
function item(wrapper, name) {
	return wrapper.findAll('[data-testid="flow-step-picker-item"]').find((el) => el.text().includes(name))
}

describe('a locked step in the step picker', () => {
	it('is listed, marked locked and names the right it needs', async () => {
		const wrapper = await mountPicker()
		const email = item(wrapper, 'Send email')

		expect(email.classes()).toContain('cn-step-picker__item--locked')
		expect(email.attributes('aria-disabled')).toBe('true')
		expect(email.find('[data-testid="flow-step-picker-locked"]').text()).toBe('Locked: needs the right flow.node.send-email')
	})

	it('says it is locked when the catalogue names no right', async () => {
		const wrapper = await mountPicker()

		expect(item(wrapper, 'Mystery').find('[data-testid="flow-step-picker-locked"]').text()).toBe('Locked: you may not add this step')
	})

	it('is not placed on a click, while an open step is', async () => {
		const wrapper = await mountPicker()
		await item(wrapper, 'Send email').trigger('click')
		expect(wrapper.vm.store.nodes).toHaveLength(0)
		expect(wrapper.emitted('close')).toBeUndefined()

		await item(wrapper, 'Set fields').trigger('click')
		expect(wrapper.vm.store.nodes.map((n) => n.type)).toEqual(['openregister.set-fields'])
	})

	it('cannot be dragged onto the canvas', async () => {
		const wrapper = await mountPicker()
		const email = item(wrapper, 'Send email')

		expect(email.attributes('draggable')).toBe('false')
		await email.trigger('dragstart')
		expect(wrapper.vm.store.paletteDragType).toBeFalsy()

		await item(wrapper, 'Set fields').trigger('dragstart')
		expect(wrapper.vm.store.paletteDragType).toBe('openregister.set-fields')
	})

	it('draws no lock on an open step', async () => {
		const wrapper = await mountPicker()

		expect(item(wrapper, 'Set fields').find('[data-testid="flow-step-picker-locked"]').exists()).toBe(false)
		expect(item(wrapper, 'Set fields').attributes('aria-disabled')).toBeUndefined()
	})
})
