/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An api-call row action with `visibleWhen` on a row field is offered only on
 * the rows it matches. CnRowActions and CnContextMenu filter their actions
 * with isRowActionVisible, so this is the check both menus run.
 *
 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-a-row-action-is-offered-only-where-its-condition-holds
 */
import { isRowActionVisible } from '../../src/utils/rowActionItem.js'

const APPROVE = {
	id: 'approve',
	type: 'api-call',
	label: 'Approve',
	url: '/apps/x/api/items/{id}/approve',
	confirm: true,
	visibleWhen: { field: 'status', op: 'eq', value: 'pending' },
}

describe('an api-call row action with visibleWhen', () => {
	it('is offered on a row that matches the condition', () => {
		expect(isRowActionVisible(APPROVE, { id: 'row-1', status: 'pending' })).toBe(true)
	})

	it('is not offered on an approved row', () => {
		expect(isRowActionVisible(APPROVE, { id: 'row-2', status: 'approved' })).toBe(false)
	})

	it('is offered on every row without a condition', () => {
		const { visibleWhen, ...always } = APPROVE
		expect(visibleWhen).toBeDefined()
		expect(isRowActionVisible(always, { id: 'row-2', status: 'approved' })).toBe(true)
	})
})
