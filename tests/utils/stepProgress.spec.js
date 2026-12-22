/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * stepProgress: the state of each step (done, current, missed, todo) and the
 * summary a step progress cell reads.
 *
 * @spec openspec/specs/step-progress/spec.md
 */
import { deadlinePassed, missedWhenSkipped, stepRowFacts, stepStates, stepSummary } from '../../src/utils/stepProgress.js'

const NOW = new Date(2026, 10, 30, 12)
function steps(extra = []) {
	return [
		{ id: 'a', label: 'Termijn bewaken', date: '2026-01-01' },
		{ id: 'b', label: 'Deponering', date: '', ...(extra[1] || {}) },
		{ id: 'c', label: 'Te laat gesignaleerd', date: '2026-11-09' },
		{ id: 'd', label: 'Signaal aan het OM', date: '2026-11-20' },
		{ id: 'e', label: 'Afgesloten', date: '', ...(extra[4] || {}) },
	]
}

describe('stepStates', () => {
	it('marks the steps before the current one done and the ones after it todo', () => {
		expect(stepStates(steps(), 'd', { now: NOW }).map((s) => s.state)).toEqual(['done', 'done', 'done', 'current', 'todo'])
	})

	it('marks a skipped step missed when missedWhenSkipped is on', () => {
		expect(stepStates(steps(), 'd', { now: NOW, missedWhenSkipped: true }).map((s) => s.state)).toEqual(['done', 'missed', 'done', 'current', 'todo'])
	})

	it('marks a step missed when its row says so, but never the current one', () => {
		expect(stepStates(steps([{}, { missed: true }]), 'd', { now: NOW }).map((s) => s.state)[1]).toBe('missed')
		expect(stepStates(steps([{}, { missed: true }]), 'b', { now: NOW }).map((s) => s.state)[1]).toBe('current')
	})

	it('marks a later step missed once its deadline passed, and not on the deadline day itself', () => {
		expect(stepStates(steps([{}, {}, {}, {}, { deadline: '2026-11-29' }]), 'd', { now: NOW })[4].state).toBe('missed')
		expect(stepStates(steps([{}, {}, {}, {}, { deadline: '2026-11-30' }]), 'd', { now: NOW })[4].state).toBe('todo')
	})

	it('leaves every step todo when none is current', () => {
		expect(stepStates(steps(), 'zz', { now: NOW }).map((s) => s.state)).toEqual(['todo', 'todo', 'todo', 'todo', 'todo'])
	})
})

describe('stepSummary', () => {
	it('gives the position, the count, the current step and the missed ones', () => {
		const summary = stepSummary(stepStates(steps(), 'd', { now: NOW, missedWhenSkipped: true }))
		expect(summary.position).toBe(4)
		expect(summary.count).toBe(5)
		expect(summary.current.label).toBe('Signaal aan het OM')
		expect(summary.missed.map((s) => s.label)).toEqual(['Deponering'])
	})

	it('gives position 0 without a current step', () => {
		expect(stepSummary(stepStates(steps(), null)).position).toBe(0)
	})
})

describe('stepRowFacts and deadlinePassed', () => {
	it('reads the configured missed flag and deadline', () => {
		expect(stepRowFacts({ skipped: 'true', due: '2026-01-01' }, { missedField: 'skipped', deadlineField: 'due' })).toEqual({ missed: true, deadline: '2026-01-01' })
		expect(stepRowFacts({ skipped: true }, {})).toEqual({ missed: false, deadline: undefined })
	})

	it('treats an empty or unreadable deadline as none', () => {
		expect(deadlinePassed('', NOW)).toBe(false)
		expect(deadlinePassed('not a date', NOW)).toBe(false)
		expect(deadlinePassed('2026-11-30T11:00:00', NOW)).toBe(true)
	})
})

describe('steps reached out of order (reachedField)', () => {
	const milestones = () => [
		{ id: 'm1', label: 'Ontvangen', reached: true },
		{ id: 'm2', label: 'Compleet', reached: false },
		{ id: 'm3', label: 'Advies', reached: true },
		{ id: 'm4', label: 'Besluit', reached: false },
	]

	it('reads a reached step as done wherever it lies, and the last reached as current', () => {
		expect(stepStates(milestones(), null).map((s) => s.state)).toEqual(['done', 'todo', 'current', 'todo'])
	})

	it('keeps an explicit current step', () => {
		expect(stepStates(milestones(), 'm4').map((s) => s.state)).toEqual(['done', 'todo', 'done', 'current'])
	})

	it('draws nothing current when nothing is reached', () => {
		const none = milestones().map((m) => ({ ...m, reached: false }))
		expect(stepStates(none, null).map((s) => s.state)).toEqual(['todo', 'todo', 'todo', 'todo'])
	})

	it('reads the flag only with a reachedField', () => {
		expect(stepRowFacts({ hit: 1 }, { reachedField: 'hit' })).toEqual({ missed: false, deadline: undefined, reached: true })
		expect(stepRowFacts({ hit: true }, {})).not.toHaveProperty('reached')
	})
})

describe('missedWhenSkipped', () => {
	it('is on for true, or where the response path holds true', () => {
		expect(missedWhenSkipped(true, null)).toBe(true)
		expect(missedWhenSkipped('caseType.stepProgress', { caseType: { stepProgress: true } })).toBe(true)
		expect(missedWhenSkipped('caseType.stepProgress', { caseType: {} })).toBe(false)
		expect(missedWhenSkipped(undefined, { caseType: { stepProgress: true } })).toBe(false)
	})
})
