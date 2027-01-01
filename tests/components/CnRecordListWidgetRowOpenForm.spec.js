/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A row action of type open-form opens a form for that row and saves it to an
 * endpoint (learniq's AI processing disclosure: the school's note per feature).
 *
 * @spec openspec/changes/record-list-row-open-form/specs/record-widgets/spec.md#requirement-a-record-list-row-action-can-open-a-form-for-its-row
 */
import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnRecordListWidget from '../../src/components/CnRecordListWidget/CnRecordListWidget.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), request: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => path }))

const ITEMS = [
	{ id: 'f-1', slug: 'chat assistant', title: 'Chat assistant', note: 'Used in lessons' },
	{ id: 'f-2', slug: 'grading', title: 'Grading', note: '' },
]

const setResult = jest.fn()
const FormDialogStub = {
	name: 'CnFormDialog',
	props: ['schema', 'item', 'initialData', 'dialogTitle', 'confirmLabel'],
	emits: ['confirm', 'close'],
	methods: { setResult },
	template: '<div data-testid="row-form-stub" />',
}

async function flush() {
	for (let i = 0; i < 6; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
		await nextTick()
	}
}

const ACTION = {
	label: 'Explain',
	type: 'open-form',
	endpoint: { url: '/apps/learniq/api/ai-disclosure/notes/@row.slug', method: 'PUT' },
	formProperties: { note: { type: 'string', title: 'Explanation' } },
	props: { note: '@row.note', feature: 'Feature @row.title' },
	errorText: 'The note could not be saved',
}

function mountList() {
	return mount(CnRecordListWidget, {
		props: { content: { register: 'learniq', schema: 'aiFeature', title: '{title}', rowActions: [ACTION] }, objectId: 'p-1', objectData: { id: 'p-1' } },
		global: { stubs: { CnIcon: true, NcLoadingIcon: true, CnFormDialog: FormDialogStub } },
	})
}

async function openFormOnFirstRow(w) {
	await w.vm.runRowActionEntry(ACTION, ITEMS[0])
	await flush()
	return w.findComponent(FormDialogStub)
}

beforeEach(() => {
	axios.get.mockReset()
	axios.request.mockReset()
	setResult.mockReset()
	axios.get.mockResolvedValue({ data: { results: ITEMS, total: 2 } })
})

describe('an open-form row action', () => {
	it('opens a form with the declared fields and the row filled into its values', async () => {
		const w = mountList()
		await flush()
		expect(w.findComponent(FormDialogStub).exists()).toBe(false)

		const form = await openFormOnFirstRow(w)

		expect(form.exists()).toBe(true)
		expect(form.props('schema')).toEqual({ type: 'object', properties: ACTION.formProperties })
		expect(form.props('initialData')).toEqual({ note: 'Used in lessons', feature: 'Feature Chat assistant' })
		expect(form.props('dialogTitle')).toBe('Explain')
	})

	it('saves the declared fields to the endpoint for that row, reloads the list and closes', async () => {
		const w = mountList()
		await flush()
		const form = await openFormOnFirstRow(w)
		axios.request.mockResolvedValue({ data: {} })
		const reads = axios.get.mock.calls.length

		form.vm.$emit('confirm', { note: 'Only for drafts', other: 'dropped' })
		await flush()

		expect(axios.request).toHaveBeenCalledWith({ method: 'put', url: '/apps/learniq/api/ai-disclosure/notes/chat%20assistant', data: { note: 'Only for drafts' } })
		expect(setResult).toHaveBeenCalledWith({ success: true })
		expect(axios.get.mock.calls.length).toBeGreaterThan(reads)
		expect(w.findComponent(FormDialogStub).exists()).toBe(false)
	})

	it('keeps the form open with the server message when the save fails', async () => {
		const w = mountList()
		await flush()
		const form = await openFormOnFirstRow(w)
		axios.request.mockRejectedValue({ response: { data: { message: 'Only an administrator can explain a feature.' } } })

		form.vm.$emit('confirm', { note: 'x' })
		await flush()

		expect(setResult).toHaveBeenCalledWith({ error: 'Only an administrator can explain a feature.' })
		expect(w.findComponent(FormDialogStub).exists()).toBe(true)
	})

	it('falls back to its own error text when the server says nothing', async () => {
		const w = mountList()
		await flush()
		const form = await openFormOnFirstRow(w)
		axios.request.mockRejectedValue(new Error('network'))

		form.vm.$emit('confirm', { note: 'x' })
		await flush()

		expect(setResult).toHaveBeenCalledWith({ error: 'The note could not be saved' })
	})

	it('closes without saving when the dialog is closed', async () => {
		const w = mountList()
		await flush()
		const form = await openFormOnFirstRow(w)

		form.vm.$emit('close')
		await flush()

		expect(axios.request).not.toHaveBeenCalled()
		expect(w.findComponent(FormDialogStub).exists()).toBe(false)
	})
})
