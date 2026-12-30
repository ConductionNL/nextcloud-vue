/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A list locked by `content.editableWhen` offers no Add in the card around it
 * either: neither the catalog Add (title row or Actions menu) nor the extra
 * adds, while the condition fails on the page record or the record loads.
 * (A sent pipelinq quote drew "Add product" and "Add own line" in its Lines
 * card title row beside the locked note.)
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
 * A host context for the computed.
 *
 * @param {object|null} object The page record.
 * @param {object} content The widget content.
 * @return {object} The context.
 */
function host(object, content = CONTENT) {
	const ctx = { widget: { type: 'object-list' }, content, object, cnTranslate: (k) => k }
	ctx.catalogAddEnabled = catalogAddEnabled.call(ctx)
	return ctx
}

describe('CnDetailWidgetHost — the Add follows editableWhen', () => {
	it('offers the Add and the extra adds on a draft record', () => {
		const ctx = host({ status: 'draft' })
		expect(ctx.catalogAddEnabled).toBe(true)
		expect(catalogAddActions.call(ctx).map((a) => a.label)).toEqual(['Add own line'])
	})

	it('offers neither on a sent record', () => {
		const ctx = host({ status: 'sent' })
		expect(ctx.catalogAddEnabled).toBe(false)
		expect(catalogAddActions.call(ctx)).toEqual([])
	})

	it('offers neither while the record loads', () => {
		expect(host(null).catalogAddEnabled).toBe(false)
	})

	it('leaves a list without editableWhen alone', () => {
		const { editableWhen, ...open } = CONTENT
		expect(host(null, open).catalogAddEnabled).toBe(true)
	})
})
