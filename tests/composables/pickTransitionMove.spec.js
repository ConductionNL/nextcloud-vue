/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Which offered move a transition action stands for, and what it asks first.
 *
 * @spec openspec/changes/transition-header-action/specs/transition-header-action/spec.md
 */
import { pickTransitionMove, transitionActionInputs } from '../../src/composables/useLifecycleTransitions.js'

describe('pickTransitionMove', () => {
	const moves = [
		{ action: 'a', to: 'waiting', blocked: true },
		{ action: 'b', to: 'waiting' },
		{ action: 'c', to: 'done' },
	]

	it('finds a move by the state it leads to, an available one first', () => {
		expect(pickTransitionMove(moves, { to: 'waiting' }).action).toBe('b')
	})

	it('finds a move by its key, or one of a list of keys', () => {
		expect(pickTransitionMove(moves, { transition: 'c' }).action).toBe('c')
		expect(pickTransitionMove(moves, { transition: ['x', 'a'] }).action).toBe('a')
	})

	it('answers null for a move not offered, or an action that names none', () => {
		expect(pickTransitionMove(moves, { to: 'refused' })).toBeNull()
		expect(pickTransitionMove(moves, {})).toBeNull()
	})
})

describe('transitionActionInputs', () => {
	it('adds the reason after the move\'s own inputs, as the comment by default', () => {
		const inputs = transitionActionInputs({ inputs: [{ field: 'resultTypeId', required: true }] }, true, 'Reason')
		expect(inputs).toEqual([
			{ field: 'resultTypeId', required: true },
			{ field: 'comment', required: false, label: 'Reason', widget: 'textarea' },
		])
	})

	it('asks nothing without a reason or inputs, and keeps a field the move declares itself', () => {
		expect(transitionActionInputs({ action: 'x' }, false)).toEqual([])
		expect(transitionActionInputs({ inputs: [{ field: 'comment', required: true }] }, { required: false })).toEqual([{ field: 'comment', required: true }])
	})
})
