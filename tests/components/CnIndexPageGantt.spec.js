/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The index page's Gantt view mode: offered only with both dates, and an
 * editable chart's move PATCHes both dates on the row or goes to the app's
 * moveHandler.
 */

jest.mock('../../src/utils/objectWrite.js', () => ({
	...jest.requireActual('../../src/utils/objectWrite.js'),
	patchObject: jest.fn().mockResolvedValue({ id: 't1' }),
}))

import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'
import { patchObject } from '../../src/utils/objectWrite.js'

const { ganttSave } = CnIndexPage.computed

const move = {
	row: { id: 't1', startDate: '2026-03-02', dueDate: '2026-03-05' },
	start: Date.parse('2026-03-03T00:00:00Z'),
	end: Date.parse('2026-03-06T00:00:00Z'),
	startValue: '2026-03-03',
	endValue: '2026-03-06',
}

/**
 * The page state the computed reads.
 *
 * @param {object} gantt The gantt config.
 * @param {object} registry The app's registry.
 * @return {object} The context.
 */
function pageWith(gantt, registry = {}) {
	return {
		gantt,
		register: 'planninq',
		exportSchemaSlug: 'task',
		rowKey: 'id',
		effectiveRegistry: registry,
		resolvedCustomComponents: {},
	}
}

describe('the Gantt save of an index page', () => {
	beforeEach(() => patchObject.mockClear())

	it('is null when the chart is not editable or lacks a date field', () => {
		expect(ganttSave.call(pageWith({ startField: 'startDate', endField: 'dueDate' }))).toBeNull()
		expect(ganttSave.call(pageWith({ startField: 'startDate', editable: true }))).toBeNull()
	})

	it('PATCHes both dates on the row', async () => {
		const save = ganttSave.call(pageWith({ startField: 'startDate', endField: 'dueDate', editable: true }))

		await save(move)

		expect(patchObject).toHaveBeenCalledTimes(1)
		const [url, body] = patchObject.mock.calls[0]
		expect(url).toContain('t1')
		expect(body).toEqual({ startDate: '2026-03-03', dueDate: '2026-03-06' })
	})

	it('goes to the named moveHandler instead, with the field names', async () => {
		const handler = jest.fn().mockResolvedValue({})
		const save = ganttSave.call(pageWith(
			{ startField: 'startDate', endField: 'dueDate', editable: true, moveHandler: 'saveTaskDates' },
			{ saveTaskDates: handler },
		))

		await save(move)

		expect(patchObject).not.toHaveBeenCalled()
		expect(handler).toHaveBeenCalledWith(expect.objectContaining({ row: move.row, startField: 'startDate', endField: 'dueDate', startValue: '2026-03-03' }))
	})

	it('does not move at all when the named handler is missing', () => {
		expect(ganttSave.call(pageWith({ startField: 'startDate', endField: 'dueDate', editable: true, moveHandler: 'missing' }))).toBeNull()
	})

	it('refuses a row it cannot address', async () => {
		const save = ganttSave.call({ ...pageWith({ startField: 'startDate', endField: 'dueDate', editable: true }), register: '' })

		await expect(save({ ...move, row: {} })).rejects.toThrow('This record cannot be moved.')
	})
})
