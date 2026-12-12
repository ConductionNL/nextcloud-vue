/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A step with `onError: "branch"` draws an "On error" output, and a line from it
 * is stored with `fromExit: "error"`, the exit OpenRegister's engine sends failed
 * items down (#2833).
 */
import { createPinia, setActivePinia } from 'pinia'
import { FLOW_ERROR_EXIT, useFlowStore } from '../../src/composables/useFlowStore.js'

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
 * Seed a store with a branching step and two targets.
 *
 * @return {object} The store.
 */
function branching() {
	const store = useFlowStore()
	store.flow = {
		name: 'error branch',
		nodes: [
			{ id: 'a', type: 'openregister.http', config: {}, onError: 'branch' },
			{ id: 'b', type: 'openregister.end', config: {} },
			{ id: 'c', type: 'openregister.end', config: {} },
		],
		edges: [],
	}

	return store
}

describe('useFlowStore — error branch', () => {
	beforeEach(() => {
		setActivePinia(createPinia())
	})

	it('gives a branching step an "On error" port next to its exit', () => {
		const store = branching()

		expect(store.portsOfNode(store.nodes[0]).map((port) => port.id)).toEqual(['out', FLOW_ERROR_EXIT])
		expect(store.portsOfNode(store.nodes[1])).toBeUndefined()
		expect(store.portsOfNode({ id: 'x', onError: 'stop' })).toBeUndefined()
	})

	it('stores a line from the error port with fromExit "error"', () => {
		const store = branching()

		store.connect({ source: 'a', target: 'b', sourceHandle: null })
		store.connect({ source: 'a', target: 'c', sourceHandle: FLOW_ERROR_EXIT })

		expect(store.edges).toEqual([
			{ from: 'a', to: 'b' },
			{ from: 'a', to: 'c', fromExit: 'error' },
		])
	})

	it('keeps the normal and the error line to one target apart', () => {
		const store = branching()

		store.connect({ source: 'a', target: 'b' })
		store.connect({ source: 'a', target: 'b', sourceHandle: FLOW_ERROR_EXIT })
		store.connect({ source: 'a', target: 'b', sourceHandle: FLOW_ERROR_EXIT })

		expect(store.edges).toHaveLength(2)
	})

	it('draws the error line from the error handle, dashed in the error colour', () => {
		const store = branching()
		store.flow.edges = [{ from: 'a', to: 'b' }, { from: 'a', to: 'c', fromExit: 'error' }]

		const [normal, error] = store.canvasEdges

		expect(normal.sourceHandle).toBeUndefined()
		expect(normal.style).toBeUndefined()
		expect(error.sourceHandle).toBe('error__bottom')
		expect(error.style).toEqual({ stroke: 'var(--color-element-error, var(--color-error))', strokeDasharray: '6 4' })
		expect(error.data.label).toBe('On error')
	})
})
