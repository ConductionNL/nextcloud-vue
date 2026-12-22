/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 */
import { splitStepEdge } from '../../src/utils/flowStepList.js'

describe('splitStepEdge', () => {
	it('puts a new step on a plain line and keeps the exit and label on the first half', () => {
		const edges = [{ id: 'e1', from: 'a', to: 'b', fromExit: 'yes', label: 'Approved' }]

		expect(splitStepEdge(edges, { source: 'a', target: 'b', id: 'x' })).toEqual([
			{ id: 'e1', from: 'a', to: 'x', fromExit: 'yes', label: 'Approved' },
			{ from: 'x', to: 'b' },
		])
	})

	it('keeps the record\'s own spelling of the endpoints', () => {
		const edges = [{ source: 'a', target: 'b' }]

		expect(splitStepEdge(edges, { source: 'a', target: 'b', id: 'x' })).toEqual([
			{ source: 'a', target: 'x' },
			{ from: 'x', to: 'b' },
		])
	})

	it('replaces only the split target of a fan-out', () => {
		const edges = [{ from: 'a', to: ['b', 'c'], condition: 'ok' }]

		expect(splitStepEdge(edges, { source: 'a', target: 'b', id: 'x' })).toEqual([
			{ from: 'a', to: ['x', 'c'], condition: 'ok' },
			{ from: 'x', to: 'b' },
		])
	})

	it('lets the new step take the source\'s place in a join', () => {
		const edges = [{ from: ['a', 'c'], to: 'b', fromExit: 'done' }]

		expect(splitStepEdge(edges, { source: 'a', target: 'b', id: 'x' })).toEqual([
			{ from: ['x', 'c'], to: 'b', fromExit: 'done' },
			{ from: 'a', to: 'x', fromExit: 'done' },
		])
	})

	it('leaves the other lines where they were', () => {
		const edges = [{ from: 'z', to: 'a' }, { from: 'a', to: 'b' }, { from: 'b', to: 'c' }]
		const split = splitStepEdge(edges, { source: 'a', target: 'b', id: 'x' })

		expect(split[0]).toBe(edges[0])
		expect(split[2]).toBe(edges[2])
		expect(split).toHaveLength(4)
	})

	it('changes nothing when no record draws the line', () => {
		const edges = [{ from: 'a', to: 'b' }]

		expect(splitStepEdge(edges, { source: 'b', target: 'a', id: 'x' })).toBe(edges)
	})
})
