/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnChecklistRunWidget with `keepOffline`: an inspector without a connection
 * keeps answering. A save that fails for want of a connection keeps the
 * answers on the device and lets the inspector move on; when the connection
 * returns they are saved, and a finish asked for meanwhile follows. A reload
 * restores the kept answers. Without the option an offline save is an error.
 *
 * @spec openspec/changes/checklist-run-keeps-answers-offline/specs/checklist-run-widget/spec.md
 */
/* eslint-disable perfectionist/sort-imports -- `fake-indexeddb/auto` installs IndexedDB before the widget's photo store is used. */
import 'fake-indexeddb/auto'
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { post: jest.fn(), patch: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => path }))
jest.mock('../../src/utils/boardReferenceColumns.js', () => ({ __esModule: true, fetchReferenceObjects: jest.fn() }))
jest.mock('../../src/composables/useHeldFileUpload.js', () => ({ __esModule: true, uploadHeldFiles: jest.fn() }))

import axios from '@nextcloud/axios'
import { uploadHeldFiles } from '../../src/composables/useHeldFileUpload.js'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnChecklistRunWidget from '../../src/components/CnChecklistRunWidget/CnChecklistRunWidget.vue'
import { fetchReferenceObjects } from '../../src/utils/boardReferenceColumns.js'
import { readPhotos } from '../../src/components/CnChecklistRunWidget/keptPhotos.js'
/* eslint-enable perfectionist/sort-imports */

const QUESTIONS = [
	{ id: 'q1', text: 'Are the escape routes clear?', type: 'yes_no', position: 1 },
	{ id: 'q2', text: 'Do the emergency lights work?', type: 'yes_no', position: 2 },
]

const CONTENT = {
	questions: { register: 'app', schema: 'question', filter: {}, orderField: 'position' },
	answers: { register: 'app', schema: 'answer', filter: { run: '@objectId' }, questionField: 'question', valueField: 'answer', noteField: 'note', create: { run: '@objectId' } },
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

function mountRun(extra = {}) {
	return mount(CnChecklistRunWidget, {
		props: { content: { ...CONTENT, keepOffline: true, ...extra }, objectId: 'run-1', objectData: { id: 'run-1' } },
		global: { stubs: { NcLoadingIcon: true } },
		attachTo: document.body,
	})
}

async function goOnline() {
	online = true
	axios.post.mockResolvedValue({ data: { id: 'ans-new' } })
	window.dispatchEvent(new Event('online'))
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
	fetchReferenceObjects.mockImplementation(async ({ schema }) => (schema === 'question' ? QUESTIONS : []))
	axios.post.mockResolvedValue({ data: { id: 'ans-new' } })
	axios.patch.mockResolvedValue({ data: {} })
})

describe('CnChecklistRunWidget keepOffline', () => {
	it('🔴 keeps an answer given offline on the device and moves on', async () => {
		const w = mountRun()
		await flush()
		online = false
		axios.post.mockRejectedValue(NETWORK_ERROR)
		await w.findAll('[data-testid="cn-checklist-run-choice"]')[1].setValue(true)
		await w.find('form').trigger('submit')
		await flush()

		expect(w.find('[data-testid="cn-checklist-run-save-error"]').exists()).toBe(false)
		expect(w.find('[data-testid="cn-checklist-run-kept-offline"]').text()).toBe('Kept on this device. Sent when the connection returns.')
		expect(w.findAll('legend').map((l) => l.text())).toEqual(['Do the emergency lights work?'])
		const kept = JSON.parse(window.localStorage.getItem(Object.keys(window.localStorage).find((k) => k.startsWith('cn-checklist-run|'))))
		expect(kept.q1.value).toBe('no')
		w.unmount()
	})

	it('🔴 sends every kept answer when the connection returns', async () => {
		const w = mountRun()
		await flush()
		online = false
		axios.post.mockRejectedValue(NETWORK_ERROR)
		await w.findAll('[data-testid="cn-checklist-run-choice"]')[1].setValue(true)
		await w.find('form').trigger('submit')
		await flush()
		axios.post.mockReset()

		await goOnline()

		expect(axios.post).toHaveBeenCalledWith('/apps/openregister/api/objects/app/answer', { run: 'run-1', question: 'q1', answer: 'no', note: '' })
		expect(w.find('[data-testid="cn-checklist-run-kept-offline"]').exists()).toBe(false)
		expect(Object.keys(window.localStorage).filter((k) => k.startsWith('cn-checklist-run|'))).toEqual([])
		w.unmount()
	})

	it('finishes a run asked to finish offline once the connection returns', async () => {
		const w = mountRun({ pageSize: 2 })
		await flush()
		online = false
		axios.post.mockRejectedValue(NETWORK_ERROR)
		const choices = w.findAll('[data-testid="cn-checklist-run-choice"]')
		await choices[0].setValue(true)
		await choices[2].setValue(true)
		await w.find('form').trigger('submit')
		await flush()
		expect(w.emitted('finished')).toBeUndefined()
		axios.post.mockReset()

		await goOnline()

		expect(axios.post).toHaveBeenCalledTimes(2)
		expect(w.emitted('finished')).toHaveLength(1)
		w.unmount()
	})

	it('restores kept answers after a reload and sends them', async () => {
		const first = mountRun()
		await flush()
		online = false
		axios.post.mockRejectedValue(NETWORK_ERROR)
		await first.findAll('[data-testid="cn-checklist-run-choice"]')[1].setValue(true)
		await first.find('form').trigger('submit')
		await flush()
		first.unmount()

		online = true
		axios.post.mockReset()
		axios.post.mockResolvedValue({ data: { id: 'ans-new' } })
		const second = mountRun()
		await flush()

		expect(axios.post).toHaveBeenCalledWith('/apps/openregister/api/objects/app/answer', { run: 'run-1', question: 'q1', answer: 'no', note: '' })
		second.unmount()
	})

	it('🔴 keeps a held photo through a reload and uploads it when the connection returns', async () => {
		uploadHeldFiles.mockReset()
		uploadHeldFiles.mockResolvedValue({ failed: [], attached: { photos: [{ id: 'file-1' }] } })
		const first = mountRun()
		await flush()
		online = false
		axios.post.mockRejectedValue(NETWORK_ERROR)
		await first.findAll('[data-testid="cn-checklist-run-choice"]')[1].setValue(true)
		const photo = new File(['jpeg bytes'], 'escape-route.jpg', { type: 'image/jpeg' })
		first.vm.addPhotos({ target: { files: [photo], value: '' } }, 'q1')
		await first.find('form').trigger('submit')
		await flush()
		await wait(50)
		const key = Object.keys(window.localStorage).find((k) => k.startsWith('cn-checklist-run|'))
		expect(Object.keys(await readPhotos(key))).toEqual(['q1'])
		first.unmount()

		online = true
		axios.post.mockReset()
		axios.post.mockResolvedValue({ data: { id: 'ans-new' } })
		axios.patch.mockResolvedValue({ data: {} })
		const second = mountRun({ answers: { ...CONTENT.answers, photosField: 'photos' } })
		await flush()
		await wait(50)
		await flush()

		expect(uploadHeldFiles).toHaveBeenCalled()
		const held = uploadHeldFiles.mock.calls[0][0].held.photos
		expect(held.map((file) => file.name)).toEqual(['escape-route.jpg'])
		expect(await readPhotos(key)).toEqual({})
		second.unmount()
	})

	it('without keepOffline an offline save stays an error and the page stays', async () => {
		const w = mountRun({ keepOffline: false })
		await flush()
		online = false
		axios.post.mockRejectedValue(NETWORK_ERROR)
		await w.findAll('[data-testid="cn-checklist-run-choice"]')[1].setValue(true)
		await w.find('form').trigger('submit')
		await flush()

		expect(w.find('[data-testid="cn-checklist-run-save-error"]').text()).toBe('The answer could not be saved. Try again.')
		expect(w.findAll('legend').map((l) => l.text())).toEqual(['Are the escape routes clear?'])
		expect(window.localStorage.length).toBe(0)
		w.unmount()
	})
})
