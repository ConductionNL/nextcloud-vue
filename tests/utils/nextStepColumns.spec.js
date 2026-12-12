/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A `nextStep` column: each row's earliest open related record.
 *
 * @spec openspec/changes/object-list-totals-next-step-links/specs/object-list/spec.md
 */
import { earliestByRow, nextStepColumnsOf, nextStepLine, nextStepParams, rowRefId } from '../../src/utils/nextStepColumns.js'

const step = { register: 'pipelinq', schema: 'crmTask', foreignKey: 'leadId', filter: { status: 'open' }, titleField: 'subject', dateField: 'deadline', fallbackField: 'preferredTimeSlot' }

describe('nextStepColumns', () => {
	it('keeps only columns with a register, schema and foreign key', () => {
		const cols = [{ key: 'a', nextStep: step }, { key: 'b', nextStep: { register: 'x' } }, { key: 'c' }]
		expect(nextStepColumnsOf(cols).map((c) => c.key)).toEqual(['a'])
	})

	it('asks for the open tasks of all rows at once, by date', () => {
		const params = nextStepParams(step, ['l1', 'l2'])
		expect(params.status).toBe('open')
		expect(params.leadId).toEqual(['l1', 'l2'])
		expect(params['_order[deadline]']).toBe('asc')
		expect(params._limit).toBeGreaterThanOrEqual(50)
	})

	it('picks the earliest dated record per row, an undated one only without a dated one', () => {
		const records = [
			{ id: 't1', leadId: 'l1', subject: 'Later', deadline: '2026-12-20T10:00:00Z' },
			{ id: 't2', leadId: 'l1', subject: 'Eerst', deadline: '2026-12-15T17:00:00Z' },
			{ id: 't3', leadId: 'l1', subject: 'Zonder datum' },
			{ id: 't4', leadId: { id: 'l2' }, subject: 'Terugbellen', preferredTimeSlot: 'deze week' },
			{ id: 't5', subject: 'los' },
		]
		const byRow = earliestByRow(records, step)
		expect(byRow.l1.id).toBe('t2')
		expect(byRow.l2.id).toBe('t4')
		expect(Object.keys(byRow)).toEqual(['l1', 'l2'])
	})

	it('reads the title and the agenda date, or the time slot without a date', () => {
		const now = new Date('2026-12-12T12:00:00Z')
		const dated = nextStepLine({ subject: 'Offerte versturen', deadline: '2026-12-15T17:00:00Z' }, step, now)
		expect(dated.startsWith('Offerte versturen · ')).toBe(true)
		expect(dated).toMatch(/15/)
		expect(nextStepLine({ subject: 'Terugbellen', preferredTimeSlot: 'deze week' }, step, now)).toBe('Terugbellen · deze week')
		expect(nextStepLine({ subject: 'Alleen titel' }, step, now)).toBe('Alleen titel')
		expect(nextStepLine(null, step, now)).toBe('')
	})

	it('reads a row id from id, uuid or @self', () => {
		expect(rowRefId({ id: 'a' })).toBe('a')
		expect(rowRefId({ uuid: 'b' })).toBe('b')
		expect(rowRefId({ '@self': { id: 'c' } })).toBe('c')
		expect(rowRefId({})).toBe('')
	})
})
