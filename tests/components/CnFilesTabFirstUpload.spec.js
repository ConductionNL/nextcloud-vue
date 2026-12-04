/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * An object gets its folder with its first file. The tab on an object without
 * one shows its attachments list; after the first upload it looks again and
 * shows the files browser (dossiq case Files tab, 30 Nov 2026: the dropped file
 * stayed in the legacy list until a reload).
 *
 * @spec openspec/changes/files-browser-openregister-source/specs/files-browser/spec.md#requirement-the-files-tab-reads-an-objects-folder-through-openregister-by-default
 */

const { flushPromises, mount } = require('@vue/test-utils')

jest.mock('@nextcloud/capabilities', () => ({ getCapabilities: jest.fn(() => ({})) }))
jest.mock('../../src/components/CnFilesBrowser/filesBrowser.js', () => ({
	...jest.requireActual('../../src/components/CnFilesBrowser/filesBrowser.js'),
	resolveObjectFolderInfo: jest.fn(),
}))

const { resolveObjectFolderInfo } = require('../../src/components/CnFilesBrowser/filesBrowser.js')
const CnFilesTab = require('../../src/components/CnObjectSidebar/CnFilesTab.vue').default

const UUID = '1e00af1c-bd7a-4c32-aad7-6d10645b48d5'

/**
 * Mount the tab on WebDAV, its folder lookup answering `first` and then `after`.
 *
 * @param {object|null} first What the lookup answers on mount.
 * @param {object|null} after What it answers after that.
 * @param {boolean} ok Whether the upload is stored.
 * @return {Promise<object>} The wrapper.
 */
async function tabWith(first, after, ok = true) {
	resolveObjectFolderInfo.mockReset()
	resolveObjectFolderInfo.mockResolvedValueOnce(first).mockResolvedValue(after)
	global.fetch = jest.fn((url, init) => Promise.resolve(init && init.method === 'POST'
		? { ok, status: ok ? 200 : 500, json: () => Promise.resolve(ok ? {} : { error: 'refused' }) }
		: { ok: true, json: () => Promise.resolve({ results: [], total: 0 }) }))
	const wrapper = mount(CnFilesTab, {
		propsData: { objectId: UUID, register: 'dossiq', schema: 'case', source: 'webdav' },
		global: { stubs: { CnFilesBrowser: { name: 'CnFilesBrowser', props: ['rootPath'], template: '<div class="browser-stub" />' } } },
	})
	await flushPromises()
	return wrapper
}

const FILE = new File(['%PDF-1.4'], 'aanvraag.pdf', { type: 'application/pdf' })

describe('the first upload on an object without a folder', () => {
	it('shows the browser once the upload made the folder', async () => {
		const wrapper = await tabWith(null, { path: `/Open Registers/${UUID}`, name: 'Aanvraag' })
		expect(wrapper.findComponent({ name: 'CnFilesBrowser' }).exists()).toBe(false)

		await wrapper.vm.uploadFiles([FILE])
		await flushPromises()

		const browser = wrapper.findComponent({ name: 'CnFilesBrowser' })
		expect(browser.exists()).toBe(true)
		expect(browser.props('rootPath')).toBe(`/Open Registers/${UUID}`)
	})

	it('keeps the list when the upload is refused', async () => {
		const wrapper = await tabWith(null, { path: `/Open Registers/${UUID}`, name: 'Aanvraag' }, false)
		await wrapper.vm.uploadFiles([FILE])
		await flushPromises()

		expect(wrapper.findComponent({ name: 'CnFilesBrowser' }).exists()).toBe(false)
		expect(resolveObjectFolderInfo).toHaveBeenCalledTimes(1)
	})
})
