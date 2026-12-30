/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The docked step picker of the floating canvas: a panel beside the canvas
 * with a context line, a search, kinds with counts and a grid of cards. A
 * click places the step where the picker was aimed, Enter in the search
 * places the first open match, and a locked card places nothing.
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
	{ id: 'openregister.send-email', displayName: 'Send email', category: 'messaging', locked: true, requiresRight: 'flow.node.send-email' },
	{ id: 'openregister.notify', displayName: 'Notify', category: 'messaging' },
	{ id: 'openregister.set-fields', displayName: 'Set fields', category: 'logic' },
]

/**
 * Mount the docked picker over a flow with one line, aimed at that line.
 *
 * @return {Promise<object>} The wrapper.
 */
async function mountDocked() {
	const wrapper = mount(CnFlowStepPickerModal, {
		props: { docked: true, targetText: 'Between Start and End' },
		global: {
			stubs: { NcDialog: { template: '<div><slot /></div>' }, NcTextField: { template: '<input class="search-stub" />' }, NcSelect: true },
			mocks: { t: (app, s) => s },
		},
	})
	Object.assign(wrapper.vm.store, {
		flow: { id: 'f', name: 'F', nodes: [{ id: 'a', type: 'openregister.trigger-manual', x: 0, y: 0 }, { id: 'b', type: 'openregister.end', x: 0, y: 200 }], edges: [{ from: 'a', to: 'b' }] },
		nodeCatalog: CATALOGUE,
		stepTarget: { kind: 'edge', source: 'a', target: 'b' },
	})
	await wrapper.vm.$nextTick()

	return wrapper
}

/**
 * @param {object} wrapper The picker.
 * @param {string} name The step's display name.
 * @return {object} Its card.
 */
function card(wrapper, name) {
	return wrapper.findAll('[data-testid="flow-step-picker-item"]').find((el) => el.text().includes(name))
}

describe('the docked step picker', () => {
	it('shows where the step will go', async () => {
		const wrapper = await mountDocked()

		expect(wrapper.find('[data-testid="flow-step-picker-context"]').text()).toBe('Between Start and End')
	})

	it('counts the steps of every kind, and All counts them all', async () => {
		const wrapper = await mountDocked()
		const counts = Object.fromEntries(wrapper.vm.kinds.map((kind) => [kind.id, kind.count]))

		expect(counts).toEqual({ all: 3, messaging: 2, logic: 1 })
	})

	it('shows only the chosen kind', async () => {
		const wrapper = await mountDocked()

		await wrapper.find('[data-testid="flow-step-picker-kind-logic"]').trigger('click')

		const groups = wrapper.findAll('[data-testid="flow-step-picker-group"]')
		expect(groups.map((group) => group.attributes('data-category'))).toEqual(['logic'])
		expect(wrapper.find('[data-testid="flow-step-picker-kind-logic"]').attributes('aria-pressed')).toBe('true')
	})

	it('places a clicked card on the aimed line and closes', async () => {
		const wrapper = await mountDocked()
		const { store } = wrapper.vm

		await card(wrapper, 'Set fields').trigger('click')

		const added = store.nodes.find((node) => node.type === 'openregister.set-fields')
		expect(added).toBeDefined()
		expect(store.edges).toEqual([{ from: 'a', to: added.id }, { from: added.id, to: 'b' }])
		expect(wrapper.emitted('close')).toHaveLength(1)
	})

	it('places nothing for a locked card', async () => {
		const wrapper = await mountDocked()
		const { store } = wrapper.vm

		await card(wrapper, 'Send email').trigger('click')

		expect(store.nodes).toHaveLength(2)
		expect(wrapper.emitted('close')).toBeUndefined()
		expect(card(wrapper, 'Send email').attributes('draggable')).toBe('false')
	})

	it('places the first open match on Enter, skipping a locked one', async () => {
		const wrapper = await mountDocked()
		const { store } = wrapper.vm
		await wrapper.find('[data-testid="flow-step-picker-kind-messaging"]').trigger('click')

		await wrapper.find('.search-stub').trigger('keydown', { key: 'Enter' })

		expect(store.nodes.map((node) => node.type)).toContain('openregister.notify')
		expect(store.nodes.map((node) => node.type)).not.toContain('openregister.send-email')
	})

	it('closes on Escape without placing anything', async () => {
		const wrapper = await mountDocked()

		await wrapper.find('[data-testid="flow-step-picker"]').trigger('keydown', { key: 'Escape' })

		expect(wrapper.emitted('close')).toHaveLength(1)
		expect(wrapper.vm.store.nodes).toHaveLength(2)
	})
})
