/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A list locked by the record it sits on (`content.editableWhen`) offers no
 * Add in the card around it either: the host's title-row Add and its extra
 * adds go away with the list's own, so a sent quote shows no "Add product".
 *
 * @spec openspec/specs/object-list-widget/spec.md#requirement-a-list-can-be-locked-by-the-record-it-sits-on
 */
import CnDetailWidgetHost from '../../src/components/CnDetailWidgetHost/CnDetailWidgetHost.vue'

const { catalogAddEnabled, catalogAddActions } = CnDetailWidgetHost.computed

const CONTENT = {
	register: 'pipelinq',
	schema: 'salesQuoteLine',
	editableWhen: { field: 'status', op: 'eq', value: 'draft' },
	addActions: [{ label: 'Add own line', icon: 'Pencil', createDefaults: { kind: 'own' } }],
}

/**
 * The host's context for one record.
 *
 * @param {object|null} object The record the page shows.
 * @param {object} content The widget content.
 * @return {object} The context.
 */
function host(object, content = CONTENT) {
	return { widget: { type: 'object-list' }, content, object }
}

describe('CnDetailWidgetHost — Add on a locked list', () => {
	it('offers the Add while the record keeps the list editable', () => {
		expect(catalogAddEnabled.call(host({ status: 'draft' }))).toBe(true)
	})

	it.each(['sent', 'accepted', 'expired'])('offers no Add on a %s record', (status) => {
		expect(catalogAddEnabled.call(host({ status }))).toBe(false)
	})

	it('offers no Add while the record loads', () => {
		expect(catalogAddEnabled.call(host(null))).toBe(false)
	})

	it('drops the extra adds with the Add', () => {
		const ctx = { content: CONTENT, catalogAddEnabled: catalogAddEnabled.call(host({ status: 'sent' })), cnTranslate: (k) => k }
		expect(catalogAddActions.call(ctx)).toEqual([])
	})

	it('leaves a list without editableWhen as it was', () => {
		const content = { register: 'pipelinq', schema: 'salesQuoteLine' }
		expect(catalogAddEnabled.call(host(null, content))).toBe(true)
	})
})
