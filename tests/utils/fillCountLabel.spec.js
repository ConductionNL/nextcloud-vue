/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The count grammar a list's header texts share: `{total}` is the list's
 * total, `{count:<field>=<value>}` the loaded rows whose field reads that value,
 * `{sum:<field>}` the sum of that field over the loaded rows.
 *
 * @spec openspec/specs/widget-header-subtitle-counts/spec.md#requirement-a-list-can-say-its-counts-under-its-card-title
 */
import { fillCountLabel, fillWordForms } from '../../src/utils/fillCountLabel.js'

const ROWS = [{ status: 'done' }, { status: 'done' }, { status: 'open' }, { meta: { done: true } }]

describe('fillCountLabel', () => {
	it('fills the total and the per-value counts', () => {
		expect(fillCountLabel('{count:status=done} van {total} klaar, {count:meta.done=true} afgevinkt', 4, ROWS)).toBe('2 van 4 klaar, 1 afgevinkt')
	})

	it('leaves other placeholders alone', () => {
		expect(fillCountLabel('{total} in {where}', 3, [])).toBe('3 in {where}')
	})

	it('sums a numeric field over the rows (LqToday Nakijken)', () => {
		const assignments = [{ toMark: 19, title: 'Leestoets' }, { toMark: '12' }, { toMark: null }, { meta: { toMark: 4 } }]
		expect(fillCountLabel('{sum:toMark} stukken in {total} opdrachten', 2, assignments)).toBe('31 stukken in 2 opdrachten')
		expect(fillCountLabel('{sum:meta.toMark} later', 4, assignments)).toBe('4 later')
	})

	it('sums to 0 over no rows or a field that is not a number', () => {
		expect(fillCountLabel('{sum:toMark}', 0, [])).toBe('0')
		expect(fillCountLabel('{sum:title}', 1, [{ title: 'x' }])).toBe('0')
	})
})

describe('fillCountLabel word forms', () => {
	const assignments = [{ toMark: 14 }]
	const note = '{sum:toMark} {sum:toMark|stuk|stukken} in {total} {total|opdracht|opdrachten}'

	it('picks each count its own form (LqToday Nakijken)', () => {
		expect(fillCountLabel(note, 1, assignments)).toBe('14 stukken in 1 opdracht')
		expect(fillCountLabel(note, 2, [{ toMark: 19 }, { toMark: 12 }])).toBe('31 stukken in 2 opdrachten')
		expect(fillCountLabel(note, 1, [{ toMark: 1 }])).toBe('1 stuk in 1 opdracht')
	})

	it('reads other for zero without a zero form, and the zero form when given', () => {
		expect(fillCountLabel('{total} {total|opdracht|opdrachten}', 0, [])).toBe('0 opdrachten')
		expect(fillCountLabel('{total|geen opdrachten|één opdracht|veel opdrachten}', 0, [])).toBe('geen opdrachten')
		expect(fillCountLabel('{total|geen opdrachten|één opdracht|veel opdrachten}', 1, [])).toBe('één opdracht')
	})

	it('takes forms on a per-value count', () => {
		const rows = [{ status: 'done' }, { status: 'open' }]
		expect(fillCountLabel('{count:status=done} {count:status=done|stap|stappen} klaar', 2, rows)).toBe('1 stap klaar')
	})

	it('leaves a token with one form or more than three as written', () => {
		expect(fillCountLabel('{total|opdracht}', 2, [])).toBe('{total|opdracht}')
		expect(fillCountLabel('{total|a|b|c|d}', 2, [])).toBe('{total|a|b|c|d}')
	})
})

describe('fillWordForms', () => {
	it('fills named placeholders and leaves unknown ones', () => {
		expect(fillWordForms('{processed} of {total} done, {other}', { processed: 3, total: 9 })).toBe('3 of 9 done, {other}')
	})

	it('picks the one or other form by the number', () => {
		const label = 'Apply to {total} {total|case|cases}'
		expect(fillWordForms(label, { total: 1 })).toBe('Apply to 1 case')
		expect(fillWordForms(label, { total: 2 })).toBe('Apply to 2 cases')
	})

	it('takes a zero form when three forms are given', () => {
		expect(fillWordForms('{count|no cases|case|cases}', { count: 0 })).toBe('no cases')
		expect(fillWordForms('{count|no cases|case|cases}', { count: 1 })).toBe('case')
	})
})
