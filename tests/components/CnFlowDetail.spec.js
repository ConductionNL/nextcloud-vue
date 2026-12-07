/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 */

import axios from '@nextcloud/axios'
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

/**
 * Mount the canvas over a store seeded with the given state.
 *
 * @param {object} state Store overrides.
 * @return {object} The wrapper and the store.
 */
async function mountDetail(state = {}) {
	setActivePinia(createPinia())
	// The store reads the catalogues beside the flow list on mount; a seeded
	// catalogue is what that read answers, so the answer cannot empty it.
	axios.get.mockImplementation((url) => Promise.resolve({
		data: { results: (url.includes('/node-catalog') && state.nodeCatalog) ? state.nodeCatalog : [] },
	}))

	const wrapper = mount(CnFlowDetail, {
		global: {
			stubs: {
				CnGraphCanvas: {
					name: 'CnGraphCanvas',
					props: ['nodes', 'edges'],
					// Vue 3 requires a key on v-for; without it the stub renders
					// nothing and every assertion sees an empty wrapper.
					template: '<div><div v-for="n in nodes" :key="n.id"><slot name="node" :node="n" /></div></div>',
				},
				NcEmptyContent: true,
				Sitemap: true,
			},
			mocks: { t: (app, s) => s },
		},
	})

	// Seed the store the COMPONENT holds, not one from a pinia of our own.
	// tests/setup.js installs a global pinia, so `useFlowStore()` called out
	// here resolves to a different instance — seeding that one leaves the
	// component rendering an empty flow, and every assertion sees "".
	const store = wrapper.vm.store
	Object.assign(store, state)
	await wrapper.vm.$nextTick()

	return { wrapper, store }
}

describe('CnFlowDetail', () => {
	describe('node type identity', () => {
		/**
		 * THE DEFECT THIS COMPONENT EXISTS TO REMOVE.
		 *
		 * hermiq's builder drew its palette from the engine catalogue —
		 * namespaced ids — and then matched BARE ids in its labels, its config
		 * panes and its executor. Every node placed from the palette therefore
		 * fell through, was skipped at run time, and the run reported success.
		 */
		it('labels a node from the catalogue using its namespaced id', async () => {
			const { wrapper } = await mountDetail({
				nodeCatalog: [{ id: 'openregister.set-fields', displayName: 'Edit fields' }],
				flow: {
					nodes: [{ id: 'n1', type: 'openregister.set-fields', config: {} }],
					edges: [],
				},
			})

			expect(wrapper.text()).toContain('Edit fields')
		})

		it('marks a node the engine does not know, instead of rendering it as fine', async () => {
			const { wrapper } = await mountDetail({
				nodeCatalog: [{ id: 'openregister.set-fields', displayName: 'Edit fields' }],
				flow: {
					// A BARE id — what the old builder produced.
					nodes: [{ id: 'n1', type: 'set-fields', config: {} }],
					edges: [],
				},
			})

			expect(wrapper.text()).toContain('Unknown step')
		})

		/**
		 * An unreadable catalogue is not the same as "every node is unknown".
		 * Flagging all of them then would be noise that hides the real case.
		 */
		it('flags nothing when the catalogue could not be read', async () => {
			const { wrapper } = await mountDetail({
				nodeCatalog: [],
				flow: {
					nodes: [{ id: 'n1', type: 'anything', config: {} }],
					edges: [],
				},
			})

			expect(wrapper.text()).not.toContain('Unknown step')
		})

		it('turns a namespaced id into a usable class name', async () => {
			const { wrapper } = await mountDetail()

			// A dot mid-class is a compound selector, not a name, so the accent
			// silently matched nothing for every catalogue type.
			expect(wrapper.vm.typeSlug('hermiq.agent-step')).toBe('hermiq-agent-step')
		})
	})

	describe('node summary', () => {
		it('summarises whatever config is set, for any node type', async () => {
			const { wrapper } = await mountDetail()

			expect(wrapper.vm.nodeLabel({ config: { field: 'title' } })).toBe('field: title')
			expect(wrapper.vm.nodeLabel({ config: { a: '1', b: '2' } })).toBe('a: 1 +1')
		})

		it('says so when a node has no configuration yet', async () => {
			const { wrapper } = await mountDetail()

			expect(wrapper.vm.nodeLabel({ config: {} })).toBe('not configured')
		})

		it('ignores empty values so a blanked field does not read as set', async () => {
			const { wrapper } = await mountDetail()

			expect(wrapper.vm.nodeLabel({ config: { field: '', other: 'x' } })).toBe('other: x')
		})
	})

	// EDGE ROUTING TESTS REMOVED WITH THE CODE THEY COVERED.
	//
	// `edgePath()` / `edgeGeometry()` / `trimOn()` hand-computed an orthogonal
	// path back when this component drew its own edges. The Vue Flow migration
	// moved routing into `getSmoothStepPath`, and the `#edge` slot that called
	// them went with it — but the methods stayed, and so did these tests.
	//
	// So the suite kept proving that a straight run had no curve commands in a
	// path string that nothing drew. Green, specific, and describing no pixel
	// on screen: the tests were the only remaining caller, which is what made
	// the dead code look alive.
	//
	// Routing is asserted where it now happens — against a real browser in
	// `e2e/flow-canvas.e2e.js`, which is also the only place it CAN be, since
	// Vue Flow measures nodes and jsdom computes no layout.

	describe('following the route', () => {
		/**
		 * THE DEFECT: the canvas kept the previous flow, and so did the store.
		 *
		 * Vue reuses this instance when only the route PARAM changes, so
		 * `mounted` does not fire again. Without a watcher the store still held
		 * the flow the user had open — including its id — while the route said
		 * a different one. `save()` picks PUT over POST from `flow.id`, so
		 * Save on what looked like a blank "new flow" issued a PUT against the
		 * previous flow and overwrote it.
		 */
		it('reloads when the route names a different flow', async () => {
			const { wrapper, store } = await mountDetail()
			const load = jest.spyOn(store, 'load').mockResolvedValue(undefined)

			await wrapper.setProps({ id: 'flow-b' })
			await wrapper.vm.$nextTick()

			expect(load).toHaveBeenCalledWith(expect.objectContaining({ id: 'flow-b' }))
		})

		it('reloads when leaving a saved flow for a blank one', async () => {
			const { wrapper, store } = await mountDetail()
			const load = jest.spyOn(store, 'load').mockResolvedValue(undefined)

			await wrapper.setProps({ id: 'new' })
			await wrapper.vm.$nextTick()

			expect(load).toHaveBeenCalledWith(expect.objectContaining({ id: 'new' }))
		})

		it('does not reload when the id is set to what it already was', async () => {
			const { wrapper, store } = await mountDetail()
			await wrapper.setProps({ id: 'flow-a' })
			await wrapper.vm.$nextTick()

			const load = jest.spyOn(store, 'load').mockResolvedValue(undefined)
			await wrapper.setProps({ id: 'flow-a' })
			await wrapper.vm.$nextTick()

			expect(load).not.toHaveBeenCalled()
		})
	})
	describe('the toolbar zoom', () => {
		// REGRESSION. The `- 100% +` group moved a `zoom` number this component
		// owned and nothing read, so the percentage counted up and down over a
		// canvas that never moved. The canvas holds the only transform there is.
		const zoomHarness = async () => {
			setActivePinia(createPinia())
			const zoomTo = jest.fn()
			const wrapper = mount(CnFlowDetail, {
				global: {
					stubs: {
						CnGraphCanvas: {
							name: 'CnGraphCanvas',
							props: ['nodes', 'edges'],
							methods: { zoomTo },
							template: '<div />',
						},
						NcEmptyContent: true,
						Sitemap: true,
					},
					mocks: { t: (app, str) => str },
				},
			})
			await wrapper.vm.$nextTick()
			return { wrapper, zoomTo }
		}

		it('asks the CANVAS to zoom, rather than moving a number of its own', async () => {
			const { wrapper, zoomTo } = await zoomHarness()

			wrapper.vm.zoomBy(-0.1)
			expect(zoomTo).toHaveBeenCalledWith(0.9)

			wrapper.vm.zoomBy(0.25)
			expect(zoomTo).toHaveBeenLastCalledWith(1.25)

			wrapper.unmount()
		})

		it('clamps to the declared range instead of asking for an impossible zoom', async () => {
			const { wrapper, zoomTo } = await zoomHarness()

			wrapper.vm.zoomTo(99)
			expect(zoomTo).toHaveBeenLastCalledWith(wrapper.vm.maxZoom)

			wrapper.vm.zoomTo(-5)
			expect(zoomTo).toHaveBeenLastCalledWith(wrapper.vm.minZoom)

			wrapper.unmount()
		})

		it('shows the figure the canvas reports, whatever moved it', async () => {
			const { wrapper } = await zoomHarness()

			// A wheel zoom or a fit-view reaches the toolbar the same way a
			// button does: the canvas reports, the toolbar mirrors.
			wrapper.findComponent({ name: 'CnGraphCanvas' }).vm.$emit('zoom-change', 0.75)
			await wrapper.vm.$nextTick()

			expect(wrapper.vm.zoom).toBe(0.75)
			expect(wrapper.text()).toContain('75%')

			wrapper.unmount()
		})
	})

	describe('a dragged step keeps its place', () => {
		/**
		 * THE DRAG THAT NEVER SAVED.
		 *
		 * Vue Flow 1.48 sends drag frames with `dragging: true` and a position,
		 * and the drag's end with `dragging: false` and no position at all. The
		 * handler skipped the first kind and found nothing to write in the
		 * second, so a step moved on the canvas went back to its old place on
		 * the next load. Seen live: a BPMN import, one step dragged 190 px,
		 * Save, and the PUT carried the original coordinates.
		 */
		it('commits the last drag frame when the drag ends without a position', async () => {
			const { wrapper, store } = await mountDetail({
				flow: { nodes: [{ id: 'a', type: 'openregister.set-fields', position: { x: 0, y: 0 } }], edges: [] },
			})
			const moveNode = jest.spyOn(store, 'moveNode')

			wrapper.vm.onNodesChange([{ id: 'a', type: 'position', dragging: true, position: { x: 40, y: 20 } }])
			wrapper.vm.onNodesChange([{ id: 'a', type: 'position', dragging: true, position: { x: 190, y: 90 } }])
			expect(moveNode).not.toHaveBeenCalled()

			wrapper.vm.onNodesChange([{ id: 'a', type: 'position', dragging: false }])
			expect(moveNode).toHaveBeenCalledTimes(1)
			expect(moveNode).toHaveBeenCalledWith({ id: 'a', x: 190, y: 90 })

			// The frame is spent: a second settle without a position writes nothing.
			wrapper.vm.onNodesChange([{ id: 'a', type: 'position', dragging: false }])
			expect(moveNode).toHaveBeenCalledTimes(1)
		})

		it('writes a settled change that carries its own position', async () => {
			const { wrapper, store } = await mountDetail({
				flow: { nodes: [{ id: 'a', type: 'openregister.set-fields', position: { x: 0, y: 0 } }], edges: [] },
			})
			const moveNode = jest.spyOn(store, 'moveNode')

			wrapper.vm.onNodesChange([{ id: 'a', type: 'position', dragging: false, position: { x: 12, y: 34 } }])
			expect(moveNode).toHaveBeenCalledWith({ id: 'a', x: 12, y: 34 })
		})
	})

	describe('persisted node positions', () => {
		/**
		 * THE FLOW THAT LOADED AS AN EMPTY CANVAS.
		 *
		 * The server stores a node's coordinates as `position: {x, y}`. The
		 * canvas read flat `node.x` / `node.y`, which is what addNode() and
		 * moveNode() write IN MEMORY — so `Number(undefined) || 0` gave every
		 * node of every SAVED flow the origin, and the whole graph reloaded as
		 * one pile at (0, 0).
		 *
		 * It read as "the canvas renders nothing" rather than "the layout is
		 * lost", which is why it survived: a stack of 76 nodes at one point is
		 * indistinguishable from an empty canvas until you look at the DOM.
		 *
		 * Measured on a live instance before fixing: of 100 persisted flows,
		 * NOT ONE carried a flat `x`/`y` node. Every one of them rendered
		 * stacked. A brand-new flow looked fine, because its nodes had never
		 * been through the server — which is exactly why this was not caught
		 * by building a flow and looking at it.
		 */
		it('places a node from the persisted `position` shape', async () => {
			const { wrapper } = await mountDetail({
				flow: {
					nodes: [
						{ id: 'a', type: 'openregister.set-fields', position: { x: 240, y: 120 } },
						{ id: 'b', type: 'openregister.end', position: { x: 500, y: 300 } },
					],
					edges: [],
				},
			})

			const nodes = wrapper.vm.canvasNodes

			expect(nodes[0].position).toEqual({ x: 240, y: 120 })
			expect(nodes[1].position).toEqual({ x: 500, y: 300 })
			// The bug's signature: everything at the origin.
			expect(nodes.every((n) => n.position.x === 0 && n.position.y === 0)).toBe(false)
		})

		it('still places a node from the in-memory flat shape', async () => {
			const { wrapper } = await mountDetail({
				flow: {
					nodes: [{ id: 'a', type: 'openregister.set-fields', x: 80, y: 60 }],
					edges: [],
				},
			})

			expect(wrapper.vm.canvasNodes[0].position).toEqual({ x: 80, y: 60 })
		})

		/**
		 * A node with NO coordinates at all is legitimate — most generated
		 * flows carry none — and the origin is the honest answer for it. The
		 * point is that it must not drag positioned siblings down with it.
		 */
		it('leaves an unpositioned node at the origin without affecting others', async () => {
			const { wrapper } = await mountDetail({
				flow: {
					nodes: [
						{ id: 'a', type: 'openregister.set-fields' },
						{ id: 'b', type: 'openregister.end', position: { x: 500, y: 300 } },
					],
					edges: [],
				},
			})

			expect(wrapper.vm.canvasNodes[0].position).toEqual({ x: 0, y: 0 })
			expect(wrapper.vm.canvasNodes[1].position).toEqual({ x: 500, y: 300 })
		})
	})
})
