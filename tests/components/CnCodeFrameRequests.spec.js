/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A setField from the frame writes the record the page shows, through the
 * page's saveObject; a refused write shows "You cannot change this record.".
 *
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-the-frame-asks-the-page-decides
 */
import { mount } from '@vue/test-utils'
import CnCodeFrame from '../../src/components/CnCodeFrame/CnCodeFrame.vue'

const mockShowError = jest.fn()
jest.mock('@nextcloud/auth', () => ({ getCurrentUser: () => ({ uid: 'jan' }) }))
jest.mock('@nextcloud/dialogs', () => ({ showError: (...a) => mockShowError(...a), showInfo: jest.fn() }))

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const SCHEMA = { properties: { status: { type: 'string' } } }

function mountFrame(saveObject) {
	return mount(CnCodeFrame, {
		props: { pageId: 'asset', codeFrameUrl: () => '/apps/buildiq/code/asset', inputs: ['object'], object: { id: 7, status: 'open' }, schema: SCHEMA, saveObject },
		attachTo: document.body,
	})
}
const post = (w, data) => window.dispatchEvent(new MessageEvent('message', { data: { channel: w.vm.channel, ...data }, origin: 'null', source: w.find('iframe').element.contentWindow }))

afterEach(() => {
	document.body.innerHTML = ''
	mockShowError.mockReset()
})

describe('CnCodeFrame requests', () => {
	it('writes the shown record on setField, whatever id the message names', async () => {
		const saveObject = jest.fn(async () => ({}))
		const w = mountFrame(saveObject)
		post(w, { type: 'setField', field: 'status', value: 'closed', id: 99 })
		await flush()
		expect(saveObject).toHaveBeenCalledWith({ id: 7, status: 'closed' })
	})

	it('shows the refusal when the server refuses', async () => {
		const w = mountFrame(jest.fn(async () => {
			throw new Error('403')
		}))
		post(w, { type: 'setField', field: 'status', value: 'closed' })
		await flush()
		await flush()
		expect(mockShowError).toHaveBeenCalledWith('You cannot change this record.')
	})
})
