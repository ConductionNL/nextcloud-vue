/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * The share toggle of the attachments list. A consumer's `defaultShare` wins
 * over the schema's `defaultAutoShare`; hiding the toggle means an upload
 * carries no `share` field; and a schema lookup that fails leaves the toggle
 * off, so a hiccup never starts auto-sharing uploads.
 *
 * @spec openspec/specs/publication-attachment-defaults/spec.md
 */

const { flushPromises, mount } = require('@vue/test-utils')

jest.mock('@nextcloud/capabilities', () => ({ getCapabilities: jest.fn(() => ({})) }))
jest.mock('../../src/components/CnFilesBrowser/filesBrowser.js', () => ({
	...jest.requireActual('../../src/components/CnFilesBrowser/filesBrowser.js'),
	resolveObjectFolderInfo: jest.fn().mockResolvedValue(null),
}))

const CnFilesTab = require('../../src/components/CnObjectSidebar/CnFilesTab.vue').default

const UUID = '1e00af1c-bd7a-4c32-aad7-6d10645b48d5'
const FILE = new File(['%PDF-1.4'], 'aanvraag.pdf', { type: 'application/pdf' })

/**
 * Mount the tab with a fetch whose schema answer is `schema` (an object, or
 * null for a failing lookup).
 *
 * @param {object} props Extra props.
 * @param {object|null} schema The schema the lookup answers, or null to make it fail.
 * @return {Promise<object>} The wrapper.
 */
async function tabWith(props, schema) {
	global.fetch = jest.fn((url, init) => {
		if (init && init.method === 'POST') {
			return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({}) })
		}
		if (String(url).includes('/schemas/')) {
			return schema === null
				? Promise.reject(new Error('offline'))
				: Promise.resolve({ ok: true, json: () => Promise.resolve(schema) })
		}
		return Promise.resolve({ ok: true, json: () => Promise.resolve({ results: [], total: 0 }) })
	})
	const wrapper = mount(CnFilesTab, {
		propsData: { objectId: UUID, register: 'publications', schema: 'publication', source: 'webdav', ...props },
	})
	await flushPromises()
	return wrapper
}

/** @param {jest.Mock} fetchMock The fetch mock. @return {Array} The schema lookups. */
const schemaLookups = (fetchMock) => fetchMock.mock.calls.filter(([url]) => String(url).includes('/schemas/'))

/** @param {jest.Mock} fetchMock The fetch mock. @return {FormData} The body of the upload. */
const uploadBody = (fetchMock) => fetchMock.mock.calls.find(([, init]) => init && init.method === 'POST')[1].body

describe('the share toggle of the attachments list', () => {
	beforeEach(() => {
		jest.spyOn(console, 'error').mockImplementation(() => {})
	})

	afterEach(() => {
		jest.restoreAllMocks()
	})

	it('takes the consumer\'s defaultShare and does not ask the schema', async () => {
		const wrapper = await tabWith(
			{ showShareToggle: true, defaultShare: true },
			{ configuration: { defaultAutoShare: false } },
		)

		const toggle = wrapper.find('.cn-sidebar-tab__share')
		expect(toggle.exists()).toBe(true)
		expect(wrapper.vm.share).toBe(true)
		expect(schemaLookups(global.fetch)).toHaveLength(0)

		await wrapper.vm.uploadFiles([FILE])
		expect(uploadBody(global.fetch).get('share')).toBe('true')
	})

	it('hides the toggle and sends no share field when showShareToggle is off', async () => {
		const wrapper = await tabWith({ showShareToggle: false, defaultShare: true }, null)

		expect(wrapper.find('.cn-sidebar-tab__share').exists()).toBe(false)

		await wrapper.vm.uploadFiles([FILE])
		expect(uploadBody(global.fetch).has('share')).toBe(false)
	})

	it('seeds the toggle from the schema\'s defaultAutoShare', async () => {
		const wrapper = await tabWith({ showShareToggle: true }, { configuration: { defaultAutoShare: true } })

		expect(schemaLookups(global.fetch)).toHaveLength(1)
		expect(wrapper.find('.cn-sidebar-tab__share').exists()).toBe(true)
		expect(wrapper.vm.share).toBe(true)

		await wrapper.vm.uploadFiles([FILE])
		expect(uploadBody(global.fetch).get('share')).toBe('true')
	})

	it('keeps the toggle off when the schema says nothing or the lookup fails', async () => {
		const silent = await tabWith({ showShareToggle: true }, { configuration: {} })
		expect(silent.vm.share).toBe(false)

		const failing = await tabWith({ showShareToggle: true }, null)
		expect(failing.vm.share).toBe(false)

		await failing.vm.uploadFiles([FILE])
		expect(uploadBody(global.fetch).get('share')).toBe('false')
	})
})
