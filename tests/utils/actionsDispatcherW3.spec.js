/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Wave-3 (#91) dispatch types on the unified actions dispatcher:
 * open-form (delegates to context.openForm), refresh (bumps the
 * cn:page:refresh event-bus signal), api-call (POST/PUT + success/error
 * toast + refresh, DEEP `payload` token resolution, `download: true` blob
 * flow), agent (run-on-object token resolution, 202 handling,
 * unresolved-@objectId block, hermiq-absent graceful toast — hermiq#41),
 * run-node's dialog dispatch (delegates to context.openRunNode) and its
 * `postRunNode()` POST half (subject/register/schema token resolution,
 * fail-closed on an unresolved subject, 403 handling — manifest-run-node-action),
 * and toggle (non-dispatchable — warns).
 */

import axios from '@nextcloud/axios'
import { showError, showSuccess } from '@nextcloud/dialogs'
import { emit } from '@nextcloud/event-bus'
import { triggerBlobDownload } from '../../src/components/CnIndexPage/selfModeIO.js'
import { dispatchAction, postRunNode } from '../../src/utils/actionsDispatcher.js'

jest.mock('@nextcloud/event-bus', () => ({
	emit: jest.fn(),
	subscribe: jest.fn(),
	unsubscribe: jest.fn(),
}))
jest.mock('@nextcloud/dialogs', () => ({
	__esModule: true,
	showSuccess: jest.fn(),
	showError: jest.fn(),
}))
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { post: jest.fn(), put: jest.fn(), patch: jest.fn(), get: jest.fn(), delete: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: jest.fn((p) => `/nc${p}`),
}))
jest.mock('../../src/components/CnIndexPage/selfModeIO.js', () => {
	const actual = jest.requireActual('../../src/components/CnIndexPage/selfModeIO.js')
	return {
		...actual,
		triggerBlobDownload: jest.fn(),
	}
})

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('dispatchAction — Wave 3 types (#91)', () => {
	beforeEach(() => {
		emit.mockReset()
		showSuccess.mockReset()
		showError.mockReset()
		axios.post.mockReset()
		axios.put.mockReset()
		triggerBlobDownload.mockReset()
	})

	describe('open-form', () => {
		it('delegates to context.openForm with the action', () => {
			const openForm = jest.fn()
			const action = { id: 'new-lead', label: 'New lead', type: 'open-form', schema: 'lead' }
			dispatchAction(action, { openForm })
			expect(openForm).toHaveBeenCalledWith(action)
		})

		it('warns and no-ops when context.openForm is missing', () => {
			const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
			expect(() => dispatchAction({ type: 'open-form' }, {})).not.toThrow()
			expect(warnSpy).toHaveBeenCalled()
			warnSpy.mockRestore()
		})
	})

	describe('run-node', () => {
		it('delegates to context.openRunNode with the action', () => {
			const openRunNode = jest.fn()
			const action = { id: 'generate-doc', label: 'Generate document', type: 'run-node', flowId: 'f1', nodeId: 'n1', subject: '@objectId' }
			dispatchAction(action, { openRunNode })
			expect(openRunNode).toHaveBeenCalledWith(action)
		})

		/**
		 * 🔴 mutation check: comment out the `typeof context.openRunNode !==
		 * 'function'` guard (or its `return`) and this reddens — the case
		 * falls through to `context.openRunNode(action)` on an undefined
		 * value, throwing a TypeError instead of warning.
		 */
		it('warns and no-ops when context.openRunNode is missing', () => {
			const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
			expect(() => dispatchAction({ type: 'run-node', flowId: 'f1', nodeId: 'n1' }, {})).not.toThrow()
			expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('run-node'))
			warnSpy.mockRestore()
		})
	})

	describe('refresh', () => {
		it('bumps the cn:page:refresh event-bus signal', () => {
			dispatchAction({ id: 'refresh', label: 'Refresh', type: 'refresh' }, {})
			expect(emit).toHaveBeenCalledWith('cn:page:refresh', {})
		})
	})

	describe('toggle (non-dispatchable)', () => {
		it('warns — a toggle is rendered by the header-actions surface, never dispatched', () => {
			const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
			const result = dispatchAction({ type: 'toggle' }, {})
			expect(result).toBeUndefined()
			expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('toggle'))
			warnSpy.mockRestore()
		})
	})

	describe('api-call', () => {
		it('POSTs the resolved endpoint, shows a success toast, and bumps the refresh signal', async () => {
			axios.post.mockResolvedValue({ data: { ok: true } })
			const result = await dispatchAction(
				{
					id: 'approve',
					label: 'Approve',
					type: 'api-call',
					url: '/apps/shillinq/api/payment-runs/@objectId/approve',
					params: { note: 'ok' },
					successMessage: 'Approved',
				},
				{ tokenCtx: { objectId: '42' } },
			)
			await flush()

			expect(axios.post).toHaveBeenCalledWith(
				'/nc/apps/shillinq/api/payment-runs/42/approve',
				{ note: 'ok' },
			)
			expect(showSuccess).toHaveBeenCalledWith('Approved')
			expect(emit).toHaveBeenCalledWith('cn:page:refresh', {})
			expect(result).toEqual({ ok: true, data: { ok: true } })
		})

		it('honours method: PUT and resolves token params', async () => {
			axios.put.mockResolvedValue({ data: {} })
			await dispatchAction(
				{
					type: 'api-call',
					method: 'PUT',
					url: '/apps/x/api/state',
					params: { user: '@me', when: '@today' },
				},
				{ tokenCtx: { workspace: {} } },
			)
			await flush()

			expect(axios.put).toHaveBeenCalledTimes(1)
			const body = axios.put.mock.calls[0][1]
			// @me resolves via @nextcloud/auth (falls back to '' in jsdom) — the
			// point is the token grammar ran, not the exact user id.
			expect(body).toHaveProperty('when')
		})

		it('honours method: PATCH and sends only the payload', async () => {
			axios.patch.mockResolvedValue({ data: { id: 'c1' } })
			const result = await dispatchAction(
				{
					type: 'api-call',
					method: 'PATCH',
					url: '/apps/openregister/api/objects/dossiq/toestemming/@objectId',
					payload: { withdrawn: true },
				},
				{ tokenCtx: { objectId: 'c1' } },
			)
			await flush()

			expect(axios.patch).toHaveBeenCalledTimes(1)
			expect(axios.patch.mock.calls[0][0]).toBe('/nc/apps/openregister/api/objects/dossiq/toestemming/c1')
			expect(axios.patch.mock.calls[0][1]).toEqual({ withdrawn: true })
			expect(axios.post).not.toHaveBeenCalled()
			expect(result.ok).toBe(true)
		})

		it('honours method: DELETE and sends the payload as request data', async () => {
			axios.delete.mockResolvedValue({ data: { frozen: null } })
			const result = await dispatchAction(
				{
					type: 'api-call',
					method: 'DELETE',
					url: '/apps/openregister/api/objects/pipelinq/client/@objectId/freeze',
					payload: { reason: 'Address correction' },
				},
				{ tokenCtx: { objectId: 'k1' } },
			)
			await flush()

			expect(axios.delete).toHaveBeenCalledWith(
				'/nc/apps/openregister/api/objects/pipelinq/client/k1/freeze',
				{ data: { reason: 'Address correction' } },
			)
			expect(axios.post).not.toHaveBeenCalled()
			expect(emit).toHaveBeenCalledWith('cn:page:refresh', {})
			expect(result.ok).toBe(true)
		})

		it('leaves for onSuccessRoute instead of refreshing a page whose record it deleted', async () => {
			axios.delete.mockResolvedValue({ data: null })
			const router = { push: jest.fn() }
			const result = await dispatchAction(
				{
					type: 'api-call',
					method: 'DELETE',
					url: '/apps/openregister/api/objects/dossiq/brpPerson/@objectId',
					onSuccessRoute: 'Contacts',
				},
				{ tokenCtx: { objectId: 'p1' }, router },
			)
			await flush()

			expect(axios.delete).toHaveBeenCalledWith('/nc/apps/openregister/api/objects/dossiq/brpPerson/p1', { data: {} })
			expect(router.push).toHaveBeenCalledWith({ name: 'Contacts', params: {} })
			expect(emit).not.toHaveBeenCalledWith('cn:page:refresh', {})
			expect(result.ok).toBe(true)
		})

		it('takes the route id from the answer field named by onSuccessRoute.idField', async () => {
			axios.post.mockResolvedValue({ data: { reportId: 'rep-7', report: { id: 'x' } } })
			const router = { push: jest.fn() }
			await dispatchAction(
				{
					type: 'api-call',
					url: '/apps/humaniq/api/payroll/mutations',
					params: { toRunId: '@objectId' },
					onSuccessRoute: { name: 'PayrollMutationReportDetail', idField: 'reportId' },
				},
				{ tokenCtx: { objectId: 'run-1' }, router },
			)
			await flush()

			expect(router.push).toHaveBeenCalledWith({ name: 'PayrollMutationReportDetail', params: { id: 'rep-7' } })
		})

		it('answerRouteSource reads a dot-path and gives null for a missing, empty or non-id value', () => {
			const { answerRouteSource } = require('../../src/utils/actionsDispatcher.js')
			expect(answerRouteSource({ name: 'R', idField: 'a.b' }, { a: { b: 42 } })).toEqual({ id: 42 })
			expect(answerRouteSource({ name: 'R', idField: 'a.b' }, { a: {} })).toBeNull()
			expect(answerRouteSource({ name: 'R', idField: 'id' }, { id: '' })).toBeNull()
			expect(answerRouteSource({ name: 'R', idField: 'id' }, { id: { x: 1 } })).toBeNull()
			expect(answerRouteSource({ name: 'R' }, { id: 'a' })).toBeNull()
			expect(answerRouteSource('R', { id: 'a' })).toBeNull()
		})

		it('shows an error toast and returns { ok: false } on failure, and does NOT refresh', async () => {
			axios.post.mockRejectedValue({ response: { data: { error: 'Not allowed' } } })
			const result = await dispatchAction(
				{ type: 'api-call', url: '/apps/x/api/act' },
				{ tokenCtx: {} },
			)
			await flush()

			expect(showError).toHaveBeenCalledWith('Not allowed')
			expect(emit).not.toHaveBeenCalled()
			expect(result.ok).toBe(false)
		})

		it('skips the call (with a warn) when a required URL token is unresolved', async () => {
			const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
			const result = await dispatchAction(
				{ type: 'api-call', url: '', params: {} },
				{ tokenCtx: {} },
			)
			expect(axios.post).not.toHaveBeenCalled()
			expect(result.ok).toBe(false)
			expect(warnSpy).toHaveBeenCalled()
			warnSpy.mockRestore()
		})

		it('does not refresh when action.refresh is false', async () => {
			axios.post.mockResolvedValue({ data: {} })
			await dispatchAction(
				{ type: 'api-call', url: '/apps/x/api/act', refresh: false },
				{ tokenCtx: {} },
			)
			await flush()
			expect(emit).not.toHaveBeenCalled()
		})

		it('interpolates the {objectId} brace form in the url', async () => {
			axios.post.mockResolvedValue({ data: {} })
			await dispatchAction(
				{ type: 'api-call', url: '/apps/x/api/objects/{objectId}/act' },
				{ tokenCtx: { objectId: '99' } },
			)
			await flush()
			expect(axios.post).toHaveBeenCalledWith('/nc/apps/x/api/objects/99/act', {})
		})

		describe('payload — deep token resolution', () => {
			it('resolves @objectId nested inside an array of objects, and payload wins over params', async () => {
				axios.post.mockResolvedValue({ data: { ok: true } })
				await dispatchAction(
					{
						type: 'api-call',
						url: '/apps/docudesk/api/documents/generate',
						payload: {
							template: 'invoice',
							dataRefs: [{ register: 'crm', schema: 'lead', id: '@objectId' }],
						},
						params: { shouldBeIgnored: true },
					},
					{ tokenCtx: { objectId: '42' } },
				)
				await flush()

				expect(axios.post).toHaveBeenCalledWith(
					'/nc/apps/docudesk/api/documents/generate',
					{
						template: 'invoice',
						dataRefs: [{ register: 'crm', schema: 'lead', id: '42' }],
					},
				)
			})

			it('resolves @object.<field> and drops an unresolved optional @workspace token nested in an object', async () => {
				axios.post.mockResolvedValue({ data: {} })
				await dispatchAction(
					{
						type: 'api-call',
						url: '/apps/x/api/act',
						payload: {
							meta: { client: '@object.clientName', note: '@workspace.note?' },
						},
					},
					{ tokenCtx: { object: { clientName: 'Acme' }, workspace: {} } },
				)
				await flush()

				expect(axios.post).toHaveBeenCalledWith(
					'/nc/apps/x/api/act',
					{ meta: { client: 'Acme' } },
				)
			})

			it('BLOCKS the call (with a warn) when a required @object.<field> token nested in the payload is unresolved', async () => {
				const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
				const result = await dispatchAction(
					{
						type: 'api-call',
						url: '/apps/x/api/act',
						payload: { dataRefs: [{ id: '@objectId' }] },
					},
					{ tokenCtx: {} },
				)
				expect(axios.post).not.toHaveBeenCalled()
				expect(result.ok).toBe(false)
				expect(warnSpy).toHaveBeenCalled()
				warnSpy.mockRestore()
			})
		})

		describe('download: true', () => {
			it('requests a blob response, triggers a browser download named from Content-Disposition, and does NOT refresh by default', async () => {
				const blob = new Blob(['%PDF'])
				axios.post.mockResolvedValue({
					data: blob,
					headers: { 'content-disposition': 'attachment; filename="invoice-42.pdf"' },
				})
				const result = await dispatchAction(
					{
						type: 'api-call',
						url: '/apps/docudesk/api/documents/generate',
						payload: { dataRefs: [{ id: '@objectId' }] },
						download: true,
						successMessage: 'Document generated',
					},
					{ tokenCtx: { objectId: '42' } },
				)
				await flush()

				expect(axios.post).toHaveBeenCalledWith(
					'/nc/apps/docudesk/api/documents/generate',
					{ dataRefs: [{ id: '42' }] },
					{ responseType: 'blob' },
				)
				expect(triggerBlobDownload).toHaveBeenCalledWith(blob, 'invoice-42.pdf')
				expect(showSuccess).toHaveBeenCalledWith('Document generated')
				expect(emit).not.toHaveBeenCalled()
				expect(result.ok).toBe(true)
			})

			// @spec openspec/specs/api-call-get-download/spec.md#requirement-an-api-call-can-get-a-download
			it('GETs with the resolved params as the query string, dropping an unresolved optional one', async () => {
				const blob = new Blob(['"Zaaktype"'])
				axios.get.mockResolvedValue({ data: blob, headers: { 'content-disposition': 'attachment; filename="doorlooptijd.csv"' } })
				const result = await dispatchAction(
					{
						type: 'api-call',
						method: 'GET',
						url: '/apps/dossiq/api/doorlooptijd/metrics',
						params: { format: 'csv', period: '@workspace.datePreset', caseType: '@workspace.caseType?' },
						download: true,
					},
					{ tokenCtx: { workspace: { datePreset: '3m' } } },
				)
				await flush()

				expect(axios.get).toHaveBeenCalledWith(
					'/nc/apps/dossiq/api/doorlooptijd/metrics',
					{ params: { format: 'csv', period: '3m' }, responseType: 'blob' },
				)
				expect(axios.post).not.toHaveBeenCalled()
				expect(triggerBlobDownload).toHaveBeenCalledWith(blob, 'doorlooptijd.csv')
				expect(result.ok).toBe(true)
			})

			it('falls back to the token-resolved filename when there is no Content-Disposition header', async () => {
				const blob = new Blob(['%PDF'])
				axios.post.mockResolvedValue({ data: blob, headers: {} })
				await dispatchAction(
					{
						type: 'api-call',
						url: '/apps/docudesk/api/documents/generate',
						download: true,
						filename: 'invoice-@objectId.pdf',
					},
					{ tokenCtx: { objectId: '7' } },
				)
				await flush()
				expect(triggerBlobDownload).toHaveBeenCalledWith(blob, 'invoice-7.pdf')
			})

			it("falls back to 'download.pdf' when neither Content-Disposition nor filename is available", async () => {
				const blob = new Blob(['%PDF'])
				axios.post.mockResolvedValue({ data: blob, headers: {} })
				await dispatchAction(
					{ type: 'api-call', url: '/apps/x/api/act', download: true },
					{ tokenCtx: {} },
				)
				await flush()
				expect(triggerBlobDownload).toHaveBeenCalledWith(blob, 'download.pdf')
			})

			it('DOES refresh after a download when refresh: true is explicit', async () => {
				const blob = new Blob(['%PDF'])
				axios.post.mockResolvedValue({ data: blob, headers: {} })
				await dispatchAction(
					{ type: 'api-call', url: '/apps/x/api/act', download: true, refresh: true },
					{ tokenCtx: {} },
				)
				await flush()
				expect(emit).toHaveBeenCalledWith('cn:page:refresh', {})
			})
		})

		describe('agent (hermiq#41)', () => {
			it('POSTs run-on-object with the resolved object context, toasts "Run queued", and refreshes', async () => {
				axios.post.mockResolvedValue({ data: { status: 'accepted', correlationId: 'abc', mode: 'async' } })
				const result = await dispatchAction(
					{
						id: 'summarise',
						label: 'Summarise',
						type: 'agent',
						agent: 'agent-uuid-1',
					},
					{ tokenCtx: { register: 'crm', schema: 'lead', objectId: '42' } },
				)
				await flush()

				expect(axios.post).toHaveBeenCalledWith(
					'/nc/apps/hermiq/api/agents/agent-uuid-1/run-on-object',
					{ register: 'crm', schema: 'lead', objectId: '42' },
				)
				expect(showSuccess).toHaveBeenCalledWith('Run queued')
				expect(emit).toHaveBeenCalledWith('cn:page:refresh', {})
				expect(result.ok).toBe(true)
			})

			it('folds in resultField / skill and the token-interpolated prompt', async () => {
				axios.post.mockResolvedValue({ data: {} })
				await dispatchAction(
					{
						type: 'agent',
						agent: 'agent-uuid-1',
						skill: 'summarise-v1',
						resultField: 'aiSummary',
						prompt: 'Summarise @object.title',
						successMessage: 'Off it goes',
					},
					{ tokenCtx: { register: 'crm', schema: 'lead', objectId: '7', object: { title: 'Acme deal' } } },
				)
				await flush()

				expect(axios.post).toHaveBeenCalledWith(
					'/nc/apps/hermiq/api/agents/agent-uuid-1/run-on-object',
					{
						register: 'crm',
						schema: 'lead',
						objectId: '7',
						resultField: 'aiSummary',
						skill: 'summarise-v1',
						prompt: 'Summarise Acme deal',
					},
				)
				expect(showSuccess).toHaveBeenCalledWith('Off it goes')
			})

			it('lets explicit register/schema/objectId override the page context', async () => {
				axios.post.mockResolvedValue({ data: {} })
				await dispatchAction(
					{
						type: 'agent',
						agent: 'agent-uuid-1',
						register: 'other',
						schema: 'invoice',
						objectId: '99',
					},
					{ tokenCtx: { register: 'crm', schema: 'lead', objectId: '42' } },
				)
				await flush()
				expect(axios.post).toHaveBeenCalledWith(
					'/nc/apps/hermiq/api/agents/agent-uuid-1/run-on-object',
					{ register: 'other', schema: 'invoice', objectId: '99' },
				)
			})

			it('BLOCKS the call (with a warn) when the required @objectId is unresolved', async () => {
				const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
				const result = await dispatchAction(
					{ type: 'agent', agent: 'agent-uuid-1' },
					{ tokenCtx: { register: 'crm', schema: 'lead' } },
				)
				expect(axios.post).not.toHaveBeenCalled()
				expect(result.ok).toBe(false)
				expect(warnSpy).toHaveBeenCalled()
				warnSpy.mockRestore()
			})

			it('BLOCKS the call when no agent is declared', async () => {
				const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
				const result = await dispatchAction(
					{ type: 'agent' },
					{ tokenCtx: { register: 'crm', schema: 'lead', objectId: '42' } },
				)
				expect(axios.post).not.toHaveBeenCalled()
				expect(result.ok).toBe(false)
				warnSpy.mockRestore()
			})

			it('fail-closes with the server message on a 403', async () => {
				axios.post.mockRejectedValue({ response: { status: 403, data: { error: 'Forbidden' } } })
				const result = await dispatchAction(
					{ type: 'agent', agent: 'a1' },
					{ tokenCtx: { register: 'crm', schema: 'lead', objectId: '42' } },
				)
				await flush()
				expect(showError).toHaveBeenCalledWith('Forbidden')
				expect(emit).not.toHaveBeenCalled()
				expect(result.ok).toBe(false)
			})

			it('surfaces a graceful "runtime unavailable" toast when hermiq is absent (404, no structured body)', async () => {
				axios.post.mockRejectedValue({ response: { status: 404, data: '' } })
				const result = await dispatchAction(
					{ type: 'agent', agent: 'a1' },
					{ tokenCtx: { register: 'crm', schema: 'lead', objectId: '42' } },
				)
				await flush()
				expect(showError).toHaveBeenCalledWith('Agent runtime unavailable')
				expect(result.ok).toBe(false)
			})

			it('uses the server message on a 404 that DOES carry a structured error (object not found)', async () => {
				axios.post.mockRejectedValue({ response: { status: 404, data: { error: 'Object not found' } } })
				await dispatchAction(
					{ type: 'agent', agent: 'a1' },
					{ tokenCtx: { register: 'crm', schema: 'lead', objectId: '42' } },
				)
				await flush()
				expect(showError).toHaveBeenCalledWith('Object not found')
			})

			it('does not refresh when action.refresh is false', async () => {
				axios.post.mockResolvedValue({ data: {} })
				await dispatchAction(
					{ type: 'agent', agent: 'a1', refresh: false },
					{ tokenCtx: { register: 'crm', schema: 'lead', objectId: '42' } },
				)
				await flush()
				expect(emit).not.toHaveBeenCalled()
			})
		})

		describe('run-node — postRunNode() (manifest-run-node-action / or-flow-run-node)', () => {
			it('POSTs subject+config to the direct-invoke endpoint, toasts, and refreshes', async () => {
				axios.post.mockResolvedValue({ data: { uuid: 'run-1', status: 'completed' } })
				const result = await postRunNode(
					{ flowId: 'flow-1', nodeId: 'merge-template' },
					{ tokenCtx: { register: 'crm', schema: 'case', objectId: 'obj-1' } },
					{ templateSlug: 'welcome' },
				)
				await flush()

				expect(axios.post).toHaveBeenCalledWith(
					'/nc/apps/openregister/api/flows/flow-1/nodes/merge-template/run',
					{ subject: { uuid: 'obj-1', register: 'crm', schema: 'case' }, config: { templateSlug: 'welcome' } },
				)
				expect(showSuccess).toHaveBeenCalledWith('Run completed.')
				expect(emit).toHaveBeenCalledWith('cn:page:refresh', {})
				expect(result.ok).toBe(true)
			})

			it('defaults config to {} for a node with no declared fields', async () => {
				axios.post.mockResolvedValue({ data: {} })
				await postRunNode(
					{ flowId: 'flow-1', nodeId: 'n1' },
					{ tokenCtx: { register: 'crm', schema: 'case', objectId: 'obj-1' } },
				)
				await flush()
				expect(axios.post).toHaveBeenCalledWith(
					expect.any(String),
					expect.objectContaining({ config: {} }),
				)
			})

			it('lets an explicit subject/register/schema override the page context', async () => {
				axios.post.mockResolvedValue({ data: {} })
				await postRunNode(
					{ flowId: 'flow-1', nodeId: 'n1', subject: 'other-obj', register: 'other-reg', schema: 'other-schema' },
					{ tokenCtx: { register: 'crm', schema: 'case', objectId: 'obj-1' } },
				)
				await flush()
				expect(axios.post).toHaveBeenCalledWith(
					expect.any(String),
					expect.objectContaining({ subject: { uuid: 'other-obj', register: 'other-reg', schema: 'other-schema' } }),
				)
			})

			/**
			 * 🔴 mutation check: relax any ONE of the four `if (!flowId ...)`
			 * clauses in `postRunNode()` and this reddens — `axios.post` gets
			 * called with an incomplete subject reference instead of being
			 * blocked.
			 */
			it('BLOCKS the call (with a warn) when the required subject/@objectId is unresolved', async () => {
				const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
				const result = await postRunNode(
					{ flowId: 'flow-1', nodeId: 'n1' },
					{ tokenCtx: { register: 'crm', schema: 'case' } },
				)
				expect(axios.post).not.toHaveBeenCalled()
				expect(result.ok).toBe(false)
				expect(warnSpy).toHaveBeenCalled()
				warnSpy.mockRestore()
			})

			it('BLOCKS the call when flowId or nodeId is missing', async () => {
				const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
				const result = await postRunNode(
					{ nodeId: 'n1' },
					{ tokenCtx: { register: 'crm', schema: 'case', objectId: 'obj-1' } },
				)
				expect(axios.post).not.toHaveBeenCalled()
				expect(result.ok).toBe(false)
				warnSpy.mockRestore()
			})

			it('fail-closes with the server message on a 403 (no subject permission — RN-1(c))', async () => {
				axios.post.mockRejectedValue({ response: { status: 403, data: { error: 'You do not have permission to act on this object.' } } })
				const result = await postRunNode(
					{ flowId: 'flow-1', nodeId: 'n1' },
					{ tokenCtx: { register: 'crm', schema: 'case', objectId: 'obj-1' } },
				)
				await flush()
				expect(showError).toHaveBeenCalledWith('You do not have permission to act on this object.')
				expect(emit).not.toHaveBeenCalled()
				expect(result.ok).toBe(false)
			})

			it('does not refresh when action.refresh is false', async () => {
				axios.post.mockResolvedValue({ data: {} })
				await postRunNode(
					{ flowId: 'flow-1', nodeId: 'n1', refresh: false },
					{ tokenCtx: { register: 'crm', schema: 'case', objectId: 'obj-1' } },
				)
				await flush()
				expect(emit).not.toHaveBeenCalled()
			})
		})
	})
})
