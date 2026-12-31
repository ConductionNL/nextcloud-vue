/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A record list's row action that opens a dialog gives the dialog the row as
 * `object` and the row's id as `objectId`, so a confirmation dialog can name
 * the row and call the row's own url (ConductionNL/nextcloud-vue#3708).
 *
 * @spec openspec/changes/record-list-dialog-row/specs/record-list/spec.md#requirement-a-rows-dialog-receives-the-row-and-its-id
 */
import CnRecordListWidget from '../../src/components/CnRecordListWidget/CnRecordListWidget.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { request: jest.fn(), get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => path }))

const { runRowActionEntry, rowModalProps, rowIdOf } = CnRecordListWidget.methods

const ROW = { uuid: 'g-1', id: 7, principal: 'anna' }

const ACTION = {
	label: 'Revoke',
	type: 'open-modal',
	target: 'CnActionDialog',
	props: {
		config: {
			confirm: { request: { url: '/apps/x/api/items/@objectId/revoke' } },
			summary: { title: '{principal}' },
		},
	},
}

/**
 * A stand-in for the widget: the methods the row action uses, and a
 * dispatcher that records what it was given.
 *
 * @param {object} content The widget content.
 * @return {object} The context and the dispatched actions.
 */
function widget(content) {
	const dispatched = []
	const ctx = {
		content,
		actionError: '',
		tokenCtx: { objectId: null, object: null, workspace: {} },
		cnDispatchAction: (action) => dispatched.push(action),
	}
	ctx.rowIdOf = rowIdOf.bind(ctx)
	ctx.rowModalProps = rowModalProps.bind(ctx)
	return { ctx, dispatched }
}

describe('CnRecordListWidget row action dialog', () => {
	it('opens the dialog with the row as object and its rowIdField as objectId', async () => {
		const { ctx, dispatched } = widget({ rowIdField: 'uuid', rowActions: [ACTION] })

		await runRowActionEntry.call(ctx, ACTION, ROW)

		expect(dispatched).toHaveLength(1)
		const props = dispatched[0].props
		expect(props.object).toBe(ROW)
		expect(props.objectId).toBe('g-1')
		expect(props.row).toBe(ROW)
		// The url token is left for the dialog, which fills it with objectId.
		expect(props.config.confirm.request.url).toBe('/apps/x/api/items/@objectId/revoke')
		expect(dispatched[0].target).toBe('CnActionDialog')
		expect(dispatched[0].label).toBeUndefined()
	})

	it('keeps an objectId the action names itself', async () => {
		const { ctx, dispatched } = widget({ rowIdField: 'uuid' })
		const own = { ...ACTION, props: { ...ACTION.props, objectId: 'other' } }

		await runRowActionEntry.call(ctx, own, ROW)

		expect(dispatched[0].props.objectId).toBe('other')
		expect(dispatched[0].props.object).toBe(ROW)
	})

	it('falls back to the row id and leaves objectId out when the row has none', async () => {
		const { ctx, dispatched } = widget({})

		await runRowActionEntry.call(ctx, ACTION, ROW)
		await runRowActionEntry.call(ctx, ACTION, { principal: 'bram' })

		expect(dispatched[0].props.objectId).toBe('7')
		expect('objectId' in dispatched[1].props).toBe(false)
		expect(dispatched[1].props.object).toEqual({ principal: 'bram' })
	})

	it('does not give a handler action the dialog props', async () => {
		const { ctx, dispatched } = widget({ rowIdField: 'uuid' })

		await runRowActionEntry.call(ctx, { label: 'Do', type: 'handler', handler: 'doIt' }, ROW)

		expect(dispatched[0].props).toBeUndefined()
		expect(dispatched[0].args).toEqual([ROW])
	})
})
