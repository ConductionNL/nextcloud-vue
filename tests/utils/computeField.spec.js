/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */
import { COMPUTE_KINDS, computeField } from '../../src/utils/computeField.js'

describe('computeField', () => {
	const now = new Date('2026-12-29T12:00:00Z')

	it('answers null for a missing record, spec or unknown kind', () => {
		expect(computeField(null, { kind: 'count', of: 'items' })).toBeNull()
		expect(computeField({ items: [] }, null)).toBeNull()
		expect(computeField({ items: [] }, { kind: 'nope' })).toBeNull()
	})

	it('measures the days between two dates, and until now without `to`', () => {
		const record = { start: '2026-12-01T00:00:00Z', end: '2026-12-11T06:00:00Z' }
		expect(computeField(record, { kind: 'duration', from: 'start', to: 'end' })).toBe(10)
		expect(computeField(record, { kind: 'duration', from: 'start', to: 'end', unit: 'hours' })).toBe(246)
		expect(computeField(record, { kind: 'duration', from: 'start' }, now)).toBe(28)
		expect(computeField({ start: 'not a date' }, { kind: 'duration', from: 'start' }, now)).toBeNull()
	})

	it('sums a field over a related list and skips items without a number', () => {
		const record = { lines: [{ amount: 10.5 }, { amount: '4' }, { amount: null }, {}] }
		expect(computeField(record, { kind: 'sum', of: 'lines', field: 'amount' })).toBe(14.5)
		expect(computeField({ hours: [1, 2, 3] }, { kind: 'sum', of: 'hours' })).toBe(6)
		expect(computeField({ lines: 'x' }, { kind: 'sum', of: 'lines', field: 'amount' })).toBeNull()
	})

	it('counts a related list', () => {
		expect(computeField({ tasks: [{}, {}] }, { kind: 'count', of: 'tasks' })).toBe(2)
		expect(computeField({}, { kind: 'count', of: 'tasks' })).toBeNull()
	})

	it('maps a value to its label, with a fallback', () => {
		const spec = { kind: 'map', field: 'status', labels: { open: 'Open', 1: 'First' }, fallback: 'Other' }
		expect(computeField({ status: 'open' }, spec)).toBe('Open')
		expect(computeField({ status: 1 }, spec)).toBe('First')
		expect(computeField({ status: 'closed' }, spec)).toBe('Other')
		expect(computeField({ status: 'toString' }, { kind: 'map', field: 'status', labels: {} })).toBeNull()
	})

	it('evaluates a formula over named fields', () => {
		const spec = { kind: 'formula', formula: 'A-B', vars: { A: 'budget', B: 'spent.total' } }
		expect(computeField({ budget: 100, spent: { total: 30 } }, spec)).toBe(70)
		expect(computeField({ budget: 100, spent: {} }, spec)).toBeNull()
	})

	it('picks the first band the value reaches', () => {
		const spec = { kind: 'band', field: 'score', bands: [{ min: 9, label: 'Critical' }, { min: 7, label: 'High' }, { label: 'Low' }] }
		expect(computeField({ score: 9.8 }, spec)).toBe('Critical')
		expect(computeField({ score: 7 }, spec)).toBe('High')
		expect(computeField({ score: 2 }, spec)).toBe('Low')
		expect(computeField({ score: 'n/a' }, spec)).toBeNull()
	})

	it('lists the kinds it accepts', () => {
		expect(COMPUTE_KINDS).toEqual(['duration', 'sum', 'count', 'map', 'formula', 'band'])
	})
})
