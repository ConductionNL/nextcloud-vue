/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnChecklistRunWidget with `answersOnFinish`: the run holds every answer and
 * sends them all at once with `finishAction`, for a run the server keeps only
 * as a finished whole. The questions come off a picked template record; no
 * answer is written while the run is open; a refused finish keeps the run
 * open; with `keepOffline` the held answers survive a reload and a finish
 * without a connection is sent when it returns.
 *
 * @spec openspec/changes/checklist-run-sends-answers-on-finish/specs/checklist-run-widget/spec.md
 */
import 'fake-indexeddb/auto'
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { post: jest.fn(), patch: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => path }))
jest.mock('../../src/utils/boardReferenceColumns.js', () => ({ __esModule: true, fetchReferenceObjects: jest.fn() }))

import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnChecklistRunWidget from '../../src/components/CnChecklistRunWidget/CnChecklistRunWidget.vue'
import { fetchReferenceObjects } from '../../src/utils/boardReferenceColumns.js'

const TEMPLATE = {
	id: 'tpl-1',
	name: 'Fire safety',
	sections: [{
		order: 1,
		name: 'Escape routes',
		items: [
			{ id: 'i1', order: 1, label: 'Are the escape routes clear?', responseType: 'yes_no_na', photoRequired: 'if_no' },
			{ id: 'i2', order: 2, label: 'Remarks', responseType: 'text' },
		],
	}],
}

const FINISH = { type: 'api-call', url: '/apps/app/api/cases/{objectId}/checklist-results', payload: { caseType: '@object.caseType' } }

const CONTENT = {
	record: { register: 'app', schema: 'template', filter: { caseType: '@object.caseType', status: 'active' } },
	questionsPath: 'sections',
	itemsKey: 'items',
	fields: { id: 'id', text: 'label', type: 'responseType', photoRequired: 'photoRequired' },
	choiceValues: { yes: 'ja', no: 'nee', na: 'nvt' },
	answersOnFinish: true,
	pageSize: 1,
	finishAction: FINISH,
	recordIdField: 'checklistId',
}

const NETWORK_ERROR = Object.assign(new Error('Network Error'), { isAxiosError: true })

let online = true

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function flush() {
	for (let i = 0; i < 6; i++) {
		await wait(0)
		await nextTick()
	}
}

function mountRun(extra = {}, dispatch = jest.fn(async () => ({ ok: true })), objectId = 'case-1') {
	const w = mount(CnChecklistRunWidget, {
		props: { content: { ...CONTENT, ...extra }, objectId, objectData: { id: objectId, caseType: 'ct-1', checklist: 'tpl-1' } },
		global: { stubs: { NcLoadingIcon: true }, provide: { cnDispatchAction: dispatch } },
		attachTo: document.body,
	})
	return { w, dispatch }
}

async function answerBoth(w) {
	await w.findAll('[data-testid="cn-checklist-run-choice"]')[0].setValue(true)
	await w.find('form').trigger('submit')
	await flush()
	await w.find('[data-testid="cn-checklist-run-text"]').setValue('Door 3 blocked by pallets')
	await w.find('form').trigger('submit')
	await flush()
}

beforeAll(() => {
	Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => online })
})

beforeEach(() => {
	online = true
	window.localStorage.clear()
	fetchReferenceObjects.mockReset()
	axios.post.mockReset()
	axios.patch.mockReset()
	fetchReferenceObjects.mockImplementation(async () => [TEMPLATE])
})

describe('CnChecklistRunWidget answersOnFinish', () => {
	it('reads the questions off the picked template and writes nothing while the run is open', async () => {
		const { w, dispatch } = mountRun()
		await flush()
		expect(fetchReferenceObjects).toHaveBeenCalledWith(expect.objectContaining({ schema: 'template', filter: { caseType: 'ct-1', status: 'active' } }))
		expect(w.findAll('legend').map((l) => l.text())).toEqual(['Are the escape routes clear?'])
		expect(w.find('[data-testid="cn-checklist-run-photos"]').exists()).toBe(false)
		await w.findAll('[data-testid="cn-checklist-run-choice"]')[0].setValue(true)
		await w.find('form').trigger('submit')
		await flush()
		expect(dispatch).not.toHaveBeenCalled()
		expect(axios.post).not.toHaveBeenCalled()
		expect(axios.patch).not.toHaveBeenCalled()
		w.unmount()
	})

	it('🔴 sends every answer at once in the api-call payload when the run finishes, the tokens read off the page', async () => {
		const { w, dispatch } = mountRun()
		await flush()
		await answerBoth(w)
		expect(dispatch).toHaveBeenCalledTimes(1)
		const sent = dispatch.mock.calls[0][0]
		expect(sent.url).toBe(FINISH.url)
		expect(sent.payload).toEqual({
			caseType: 'ct-1',
			checklistId: 'tpl-1',
			answers: [
				{ questionId: 'i1', value: 'ja', note: '' },
				{ questionId: 'i2', value: 'Door 3 blocked by pallets', note: '' },
			],
		})
		expect(w.emitted('finished')[0][0]).toEqual({ answered: 2, total: 2, reason: 'user' })
		w.unmount()
	})

	it('names the payload key with answersField, and hands a handler the answers as its last argument', async () => {
		const first = mountRun({ answersField: 'responses' })
		await flush()
		await answerBoth(first.w)
		expect(Object.keys(first.dispatch.mock.calls[0][0].payload).sort()).toEqual(['caseType', 'checklistId', 'responses'])
		first.w.unmount()

		const second = mountRun({ finishAction: { type: 'handler', handler: 'closeRun', args: ['@objectId'] } })
		await flush()
		await answerBoth(second.w)
		expect(second.dispatch).toHaveBeenCalledWith(expect.objectContaining({
			handler: 'closeRun',
			args: ['case-1', [{ questionId: 'i1', value: 'ja', note: '' }, { questionId: 'i2', value: 'Door 3 blocked by pallets', note: '' }]],
		}))
		second.w.unmount()
	})

	it('🔴 keeps the run open with its answers when the finish is refused', async () => {
		const dispatch = jest.fn(async () => ({ ok: false, error: { response: { status: 422 } } }))
		const { w } = mountRun({}, dispatch)
		await flush()
		await answerBoth(w)
		expect(w.emitted('finished')).toBeUndefined()
		expect(w.find('[data-testid="cn-checklist-run-save-error"]').text()).toBe('The checklist could not be sent. Try again.')
		dispatch.mockResolvedValue({ ok: true })
		await w.find('form').trigger('submit')
		await flush()
		expect(dispatch).toHaveBeenCalledTimes(2)
		expect(dispatch.mock.calls[1][0].payload.answers).toHaveLength(2)
		expect(w.emitted('finished')).toHaveLength(1)
		w.unmount()
	})

	it('🔴 with keepOffline, restores the held answers after a reload, per page object', async () => {
		const first = mountRun({ keepOffline: true })
		await flush()
		await first.w.findAll('[data-testid="cn-checklist-run-choice"]')[1].setValue(true)
		await first.w.find('form').trigger('submit')
		await flush()
		first.w.unmount()

		const reloaded = mountRun({ keepOffline: true, startAt: 'firstOpen' })
		await flush()
		expect(reloaded.w.findAll('legend').map((l) => l.text())).toEqual(['Remarks'])
		expect(reloaded.w.find('[data-testid="cn-checklist-run-kept-offline"]').exists()).toBe(false)
		reloaded.w.unmount()

		const other = mountRun({ keepOffline: true, startAt: 'firstOpen' }, undefined, 'case-2')
		await flush()
		expect(other.w.findAll('legend').map((l) => l.text())).toEqual(['Are the escape routes clear?'])
		other.w.unmount()
	})

	it('🔴 with keepOffline, sends a finish asked for offline once the connection returns, then forgets the answers', async () => {
		const dispatch = jest.fn(async () => ({ ok: false, error: NETWORK_ERROR }))
		const { w } = mountRun({ keepOffline: true }, dispatch)
		await flush()
		online = false
		await answerBoth(w)
		expect(w.emitted('finished')).toBeUndefined()
		expect(w.find('[data-testid="cn-checklist-run-kept-offline"]').exists()).toBe(true)
		expect(w.find('[data-testid="cn-checklist-run-save-error"]').exists()).toBe(false)

		online = true
		dispatch.mockResolvedValue({ ok: true })
		window.dispatchEvent(new Event('online'))
		await flush()
		expect(dispatch).toHaveBeenCalledTimes(2)
		expect(dispatch.mock.calls[1][0].payload.answers).toHaveLength(2)
		expect(w.emitted('finished')).toHaveLength(1)
		expect(Object.keys(window.localStorage).filter((k) => k.startsWith('cn-checklist-run|'))).toEqual([])
		w.unmount()
	})

	it('picks the template a record beside the page names, through @context', async () => {
		const dispatch = jest.fn(async () => ({ ok: true }))
		const w = mount(CnChecklistRunWidget, {
			props: { content: { ...CONTENT, record: { register: 'app', schema: 'template', filter: { id: '@context.caseType.inspectionChecklist' } } }, objectId: 'case-1', objectData: { id: 'case-1' } },
			global: { stubs: { NcLoadingIcon: true }, provide: { cnDispatchAction: dispatch, cnObjectContext: { objectId: 'case-1', context: { caseType: { inspectionChecklist: 'tpl-1' } } } } },
			attachTo: document.body,
		})
		await flush()
		expect(fetchReferenceObjects).toHaveBeenCalledWith(expect.objectContaining({ schema: 'template', filter: { id: 'tpl-1' } }))
		expect(w.findAll('legend').map((l) => l.text())).toEqual(['Are the escape routes clear?'])
		w.unmount()
	})
})
