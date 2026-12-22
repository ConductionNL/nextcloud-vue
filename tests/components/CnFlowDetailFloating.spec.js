/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The floating canvas: one cluster at the bottom right, a "+" on every line
 * and after every loose step that aims the picker there, a card dropped on a
 * line, a "+" or the canvas lands at that place, and an empty flow starts with
 * a trigger.
 */
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import CnFlowDetail from '../../src/components/CnFlowDetail/CnFlowDetail.vue'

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

const CATALOG = [
	{ id: 'openregister.trigger-manual', displayName: 'Manual', role: 'trigger' },
	{ id: 'openregister.set-fields', displayName: 'Edit fields', role: 'step' },
	{ id: 'openregister.end', displayName: 'End', role: 'end' },
]

const FLOW = {
	name: 'F',
	nodes: [
		{ id: 'a', type: 'openregister.trigger-manual', name: 'Start', x: 0, y: 0, config: {} },
		{ id: 'b', type: 'openregister.set-fields', name: 'Fill', x: 0, y: 200, config: {} },
		{ id: 'c', type: 'openregister.end', name: 'Done', x: 0, y: 400, config: {} },
	],
	edges: [{ from: 'a', to: 'b' }],
}

/**
 * Mount the floating editor over a seeded store.
 *
 * @param {object} flow The flow document.
 * @return {Promise<object>} The wrapper.
 */
async function mountFloating(flow = FLOW) {
	setActivePinia(createPinia())
	const wrapper = mount(CnFlowDetail, {
		props: { floating: true },
		global: {
			stubs: { CnGraphCanvas: true, NcEmptyContent: true, CnFlowStepPickerModal: true, Sitemap: true },
			mocks: { t: (app, s) => s },
		},
	})
	Object.assign(wrapper.vm.store, { nodeCatalog: CATALOG, bootstrapping: false, flow: JSON.parse(JSON.stringify(flow)) })
	await wrapper.vm.$nextTick()

	return wrapper
}

/**
 * A drop event whose target sits inside a drawn line's group.
 *
 * @param {string} id The line id Vue Flow puts on the group.
 * @return {object} The event.
 */
function dropOnLine(id) {
	const group = document.createElementNS('http://www.w3.org/2000/svg', 'g')
	group.setAttribute('class', 'vue-flow__edge')
	group.setAttribute('data-id', id)
	const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
	group.appendChild(path)

	return { target: path }
}

describe('CnFlowDetail — floating canvas', () => {
	it('draws the bottom-right cluster instead of the toolbar', async () => {
		const wrapper = await mountFloating()

		expect(wrapper.find('[data-testid="flow-canvas-cluster"]').exists()).toBe(true)
		expect(wrapper.find('.cn-flow-detail__toolbar').exists()).toBe(false)
		expect(wrapper.classes()).toContain('cn-flow-detail--floating')
	})

	it('leaves the zoom controls to the cluster, so the canvas draws none of its own', async () => {
		const wrapper = await mountFloating()

		expect(wrapper.findComponent({ name: 'CnGraphCanvas' }).props('showControls')).toBe(false)
	})

	it('offers a "+" after every step nothing follows, never after an end', async () => {
		const wrapper = await mountFloating()

		expect(wrapper.vm.placing).toBe(true)
		expect(wrapper.vm.looseSteps.map((node) => node.id)).toEqual(['b'])
	})

	it('aims the picker between two steps and says so', async () => {
		const wrapper = await mountFloating()

		wrapper.vm.openPicker({ kind: 'edge', source: 'a', target: 'b' })
		await wrapper.vm.$nextTick()

		expect(wrapper.vm.store.stepTarget).toEqual({ kind: 'edge', source: 'a', target: 'b' })
		expect(wrapper.vm.pickerTargetText).toBe('Between {from} and {to}')
		expect(wrapper.findComponent({ name: 'CnFlowStepPickerModal' }).props('docked')).toBe(true)
	})

	it('forgets the aim when the picker closes', async () => {
		const wrapper = await mountFloating()
		wrapper.vm.openPicker({ kind: 'after', node: 'b' })

		wrapper.vm.closePicker()

		expect(wrapper.vm.store.stepTarget).toBeNull()
		expect(wrapper.vm.stepPickerOpen).toBe(false)
	})

	it('places a dragged card on the "+" it was dropped on', async () => {
		const wrapper = await mountFloating()
		const { store } = wrapper.vm
		store.paletteDragType = 'openregister.set-fields'

		wrapper.vm.dropOn({ kind: 'after', node: 'b' })

		const added = store.nodes[store.nodes.length - 1]
		expect(store.edges).toContainEqual({ from: 'b', to: added.id })
		expect(store.paletteDragType).toBeNull()
	})

	it('places nothing on a drop without a dragged card', async () => {
		const wrapper = await mountFloating()

		wrapper.vm.dropOn({ kind: 'after', node: 'b' })

		expect(wrapper.vm.store.nodes).toHaveLength(3)
	})

	it('splits the line a card is let go over', async () => {
		const wrapper = await mountFloating()
		const { store } = wrapper.vm
		const line = store.canvasEdges[0]
		store.paletteDragType = 'openregister.set-fields'

		wrapper.vm.onCanvasDrop({ position: { x: 500, y: 500 }, event: dropOnLine(line.id) })

		const added = store.nodes[store.nodes.length - 1]
		expect(store.edges).toEqual([{ from: 'a', to: added.id }, { from: added.id, to: 'b' }])
	})

	it('drops a card on an empty spot at that point', async () => {
		const wrapper = await mountFloating()
		const { store } = wrapper.vm
		store.paletteDragType = 'openregister.set-fields'

		wrapper.vm.onCanvasDrop({ position: { x: 300.4, y: 120.6 }, event: { target: document.body } })

		const added = store.nodes[store.nodes.length - 1]
		expect([added.x, added.y]).toEqual([300, 121])
		expect(store.edges).toHaveLength(1)
	})

	it('starts an empty flow with a trigger', async () => {
		const wrapper = await mountFloating({ name: 'Empty', nodes: [], edges: [] })

		const start = wrapper.find('[data-testid="flow-canvas-empty"]')
		expect(start.classes()).toContain('cn-flow-detail__start')
		expect(start.text()).toContain('Begin with a trigger')

		await wrapper.find('[data-testid="flow-start-add"]').trigger('click')
		expect(wrapper.vm.stepPickerOpen).toBe(true)
		expect(wrapper.vm.store.stepTarget).toBeNull()
	})

	it('offers no "+" while a run is shown', async () => {
		const wrapper = await mountFloating()
		wrapper.vm.store.inspectedRunUuid = 'run-1'
		await wrapper.vm.$nextTick()

		expect(wrapper.vm.placing).toBe(false)
	})
})
