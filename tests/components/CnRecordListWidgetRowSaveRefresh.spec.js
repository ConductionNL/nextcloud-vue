/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * After a row save, a record list whose rows come from the page's record asks
 * the page to read that record again (`cn:page:refresh`), so the row shows the
 * saved value; a list with its own source reloads its own rows instead.
 *
 * @spec openspec/changes/record-list-row-save-refreshes-page/specs/record-widgets/spec.md#requirement-a-row-save-on-rows-from-the-page-record-refreshes-the-page
 */
import axios from '@nextcloud/axios'
import { emit } from '@nextcloud/event-bus'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnRecordListWidget from '../../src/components/CnRecordListWidget/CnRecordListWidget.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), request: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => path }))
jest.mock('@nextcloud/event-bus', () => ({ emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))

const FEATURES = [
	{ slug: 'chat', name: 'Chat assistant', note: null },
	{ slug: 'grading', name: 'Grading', note: 'Teachers decide.' },
]

const FormDialogStub = {
	name: 'CnFormDialog',
	props: ['schema', 'item', 'initialData', 'dialogTitle', 'confirmLabel'],
	emits: ['confirm', 'close'],
	methods: { setResult: jest.fn() },
	template: '<div />',
}

const FORM_ACTION = {
	label: 'Explain',
	type: 'open-form',
	endpoint: { url: '/apps/learniq/api/ai-processing-disclosure/features/@row.slug/note', method: 'PUT' },
	formProperties: { note: { type: 'string', title: 'Explanation' } },
	props: { note: '@row.note' },
}

const ENDPOINT_ACTION = { label: 'Clear', endpoint: '/apps/learniq/api/features/{slug}/clear', method: 'POST' }

async function flush() {
	for (let i = 0; i < 6; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
		await nextTick()
	}
}

function mountList(content) {
	return mount(CnRecordListWidget, {
		props: { content, objectId: 'disclosure', objectData: { id: 'disclosure', features: FEATURES } },
		global: { stubs: { CnIcon: true, NcLoadingIcon: true, CnFormDialog: FormDialogStub } },
	})
}

function refreshCalls() {
	return emit.mock.calls.filter(([channel]) => channel === 'cn:page:refresh')
}

beforeEach(() => {
	axios.get.mockReset()
	axios.request.mockReset()
	emit.mockReset()
	axios.get.mockResolvedValue({ data: { results: FEATURES, total: 2 } })
	axios.request.mockResolvedValue({ data: {} })
})

describe('a row save on rows from the page record', () => {
	it('announces a page refresh after an open-form row save, without reading rows itself', async () => {
		const w = mountList({ objectRows: { path: 'features' }, title: '{name}', rowActions: [FORM_ACTION] })
		await flush()
		await w.vm.runRowActionEntry(FORM_ACTION, FEATURES[0])
		await flush()

		w.findComponent(FormDialogStub).vm.$emit('confirm', { note: 'Staff read every draft.' })
		await flush()

		expect(axios.request).toHaveBeenCalledWith({ method: 'put', url: '/apps/learniq/api/ai-processing-disclosure/features/chat/note', data: { note: 'Staff read every draft.' } })
		expect(refreshCalls()).toHaveLength(1)
		expect(axios.get).not.toHaveBeenCalled()
	})

	it('announces a page refresh after an endpoint row action', async () => {
		const w = mountList({ objectRows: { path: 'features' }, title: '{name}', rowActions: [ENDPOINT_ACTION] })
		await flush()

		await w.vm.runRowActionEntry(ENDPOINT_ACTION, FEATURES[1])
		await flush()

		expect(axios.request).toHaveBeenCalledWith({ method: 'post', url: '/apps/learniq/api/features/grading/clear' })
		expect(refreshCalls()).toHaveLength(1)
	})

	it('does not announce a page refresh when the save fails', async () => {
		const w = mountList({ objectRows: { path: 'features' }, title: '{name}', rowActions: [ENDPOINT_ACTION] })
		await flush()
		axios.request.mockRejectedValue(new Error('network'))

		await w.vm.runRowActionEntry(ENDPOINT_ACTION, FEATURES[1])
		await flush()

		expect(refreshCalls()).toHaveLength(0)
	})
})

describe('a row save on a list with its own register and schema', () => {
	it('reads its own rows again and announces no page refresh', async () => {
		const w = mountList({ register: 'learniq', schema: 'aiFeature', title: '{name}', rowActions: [FORM_ACTION] })
		await flush()
		const reads = axios.get.mock.calls.length
		await w.vm.runRowActionEntry(FORM_ACTION, FEATURES[0])
		await flush()

		w.findComponent(FormDialogStub).vm.$emit('confirm', { note: 'x' })
		await flush()

		expect(axios.get.mock.calls.length).toBeGreaterThan(reads)
		expect(refreshCalls()).toHaveLength(0)
	})
})
