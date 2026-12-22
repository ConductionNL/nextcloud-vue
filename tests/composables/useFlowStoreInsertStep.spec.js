// SPDX-License-Identifier: EUPL-1.2
// Copyright (C) 2026 Conduction B.V.
//
// Placing a step where the picker was aimed: on a line, after a loose step,
// at a canvas point, or nowhere in particular. Each is one undoable change,
// and redo takes back the undo until a new edit starts a new history.

import { createPinia, setActivePinia } from 'pinia'
import { useFlowStore } from '../../src/composables/useFlowStore.js'

/**
 * A trigger, a step and an end, in a line.
 *
 * @return {object} The store.
 */
function seeded() {
	const store = useFlowStore()
	store.flow = {
		name: 'F',
		nodes: [
			{ id: 'a', type: 'openregister.trigger-manual', x: 0, y: 0 },
			{ id: 'b', type: 'openregister.set', x: 0, y: 200 },
			{ id: 'c', type: 'openregister.end', x: 0, y: 400 },
		],
		edges: [{ id: 'e1', from: 'a', to: 'b', fromExit: 'ok' }],
	}
	return store
}

describe('useFlowStore — insertStep', () => {
	beforeEach(() => {
		setActivePinia(createPinia())
	})

	it('splits a line and places the step halfway', () => {
		const store = seeded()

		const id = store.insertStep('openregister.log', { kind: 'edge', source: 'a', target: 'b' })

		expect(id).toBeDefined()
		expect(store.edges).toEqual([
			{ id: 'e1', from: 'a', to: id, fromExit: 'ok' },
			{ from: id, to: 'b' },
		])
		const placed = store.nodes.find((node) => node.id === id)
		expect([placed.x, placed.y]).toEqual([0, 100])
	})

	it('falls back to a plain add when the aimed line does not exist', () => {
		const store = seeded()

		const id = store.insertStep('openregister.log', { kind: 'edge', source: 'b', target: 'c' })

		expect(store.nodes.map((node) => node.id)).toContain(id)
		expect(store.edges).toHaveLength(1)
	})

	it('wires a step in after a step nothing follows', () => {
		const store = seeded()

		const id = store.insertStep('openregister.log', { kind: 'after', node: 'b' })

		expect(store.edges).toContainEqual({ from: 'b', to: id })
	})

	it('drops a loose step at a canvas point', () => {
		const store = seeded()

		const id = store.insertStep('openregister.log', { kind: 'canvas', x: 31, y: 47 })
		const placed = store.nodes.find((node) => node.id === id)

		expect([placed.x, placed.y]).toEqual([31, 47])
		expect(store.edges).toHaveLength(1)
	})

	it('uses the aimed target and clears it', () => {
		const store = seeded()
		store.aimStep({ kind: 'after', node: 'b' })

		const id = store.insertStep('openregister.log')

		expect(store.edges).toContainEqual({ from: 'b', to: id })
		expect(store.stepTarget).toBeNull()
	})

	it('is one undoable change', () => {
		const store = seeded()
		const before = JSON.parse(JSON.stringify(store.flow))

		store.insertStep('openregister.log', { kind: 'edge', source: 'a', target: 'b' })
		expect(store.undo()).toBe(true)

		expect(store.flow).toEqual(before)
	})

	it('redoes the undone insert, and a new edit clears redo', () => {
		const store = seeded()
		const id = store.insertStep('openregister.log', { kind: 'edge', source: 'a', target: 'b' })
		const inserted = JSON.parse(JSON.stringify(store.flow))
		store.undo()
		expect(store.canRedo).toBe(true)

		expect(store.redo()).toBe(true)
		expect(store.flow).toEqual(inserted)
		expect(store.nodes.map((node) => node.id)).toContain(id)

		store.undo()
		store.insertStep('openregister.log', { kind: 'canvas', x: 1, y: 1 })
		expect(store.canRedo).toBe(false)
		expect(store.redo()).toBe(false)
	})
})
