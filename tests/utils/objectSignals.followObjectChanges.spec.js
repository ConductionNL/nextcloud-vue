/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/widget-subscriptions/specs/object-list-widget/spec.md
 */

import { changeConcerns, dispatchObjectsChanged, followObjectChanges } from '../../src/utils/objectSignals.js'

describe('changeConcerns', () => {
	const tasks = { register: 'tasks', schema: 'task' }

	it('matches the same pair and a part the change leaves out', () => {
		expect(changeConcerns({ register: 'tasks', schema: 'task' }, tasks)).toBe(true)
		expect(changeConcerns({ register: null, schema: 'task' }, tasks)).toBe(true)
		expect(changeConcerns({ register: 'tasks', schema: null }, tasks)).toBe(true)
	})

	it('does not match another pair or a source without a schema', () => {
		expect(changeConcerns({ register: 'tasks', schema: 'ticket' }, tasks)).toBe(false)
		expect(changeConcerns({ register: 'crm', schema: 'task' }, tasks)).toBe(false)
		expect(changeConcerns({}, { register: 'tasks' })).toBe(false)
		expect(changeConcerns({}, null)).toBe(false)
	})
})

describe('followObjectChanges', () => {
	it('calls the handler for a change that concerns a source, until stopped', () => {
		const handler = jest.fn()
		const stop = followObjectChanges(() => [{ register: 'tasks', schema: 'task' }], handler)
		dispatchObjectsChanged({ register: 'crm', schema: 'lead', id: '1' })
		dispatchObjectsChanged({ register: 'tasks', schema: 'task', id: '2' })
		expect(handler).toHaveBeenCalledTimes(1)
		expect(handler).toHaveBeenCalledWith({ register: 'tasks', schema: 'task', id: '2' })

		stop()
		dispatchObjectsChanged({ register: 'tasks', schema: 'task', id: '3' })
		expect(handler).toHaveBeenCalledTimes(1)
	})
})
