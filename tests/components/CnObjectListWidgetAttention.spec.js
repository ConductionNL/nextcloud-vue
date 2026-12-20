/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `content.attentionWhen`: a list says when a row needs the reader's action
 * (a task past due, a new ticket), so the card can carry its attention mark
 * only then (Ruben, 20 Dec 2026).
 */
import CnObjectListWidget from '../../src/components/CnObjectListWidget/CnObjectListWidget.vue'
import { indicatorApplies } from '../../src/utils/rowIndicators.js'

const attention = CnObjectListWidget.computed.attentionValue

/**
 * Evaluate the computed against a fake component.
 *
 * @param {object} content The list content.
 * @param {object[]} rows The loaded rows.
 * @return {boolean|null}
 */
function evaluate(content, rows) {
	return attention.call({ content, rows })
}

const DAY = 24 * 60 * 60 * 1000

describe('CnObjectListWidget attentionWhen', () => {
	it('says nothing when the list declares no condition', () => {
		expect(evaluate({}, [{ dueDate: '2020-01-01' }])).toBe(null)
	})

	it('needs action when a task is past due', () => {
		const content = { attentionWhen: { field: 'dueDate', before: 'now' } }
		expect(evaluate(content, [{ dueDate: new Date(Date.now() - DAY).toISOString() }])).toBe(true)
		expect(evaluate(content, [{ dueDate: new Date(Date.now() + DAY).toISOString() }, { dueDate: null }])).toBe(false)
	})

	it('takes a list of conditions, any of which counts', () => {
		const content = { attentionWhen: [{ field: 'status', equals: 'new' }, { field: 'deadline', before: 'now' }] }
		expect(evaluate(content, [{ status: 'in_progress' }, { status: 'new' }])).toBe(true)
		expect(evaluate(content, [{ status: 'in_progress' }])).toBe(false)
	})
})

describe('rowIndicators relative bounds', () => {
	it('reads now+30m as half an hour from now', () => {
		const now = new Date('2026-12-20T10:00:00Z')
		const soon = { field: 'start', after: 'now', before: 'now+30m' }
		expect(indicatorApplies(soon, { start: '2026-12-20T10:20:00Z' }, now)).toBe(true)
		expect(indicatorApplies(soon, { start: '2026-12-20T10:40:00Z' }, now)).toBe(false)
		expect(indicatorApplies({ field: 'at', after: 'now-1d' }, { at: '2026-12-19T12:00:00Z' }, now)).toBe(true)
	})
})
