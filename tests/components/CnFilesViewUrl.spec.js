/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A host that names its own view path (`viewUrl`) is the only way a file of
 * the files card and the files tab opens.
 *
 * @spec openspec/changes/files-open-through-the-hosts-view-path/specs/files-browser/spec.md#requirement-a-host-can-name-the-only-path-a-file-opens-through
 */
import { mount, shallowMount } from '@vue/test-utils'
import CnFilesCard from '../../src/components/CnFilesCard/CnFilesCard.vue'
import CnFilesTab from '../../src/components/CnObjectSidebar/CnFilesTab.vue'
import { fileViewUrl } from '../../src/utils/fileViewUrl.js'

const TEMPLATE = '/apps/decidiq/api/papers/{schema}/{objectId}/{fileId}/view'
const files = [
	{ id: 7, name: 'Raadsvoorstel.pdf', type: 'application/pdf', path: '/admin/files/Raadsvoorstel.pdf', size: 10 },
	{ id: 8, name: 'Foto.png', type: 'image/png', path: '/admin/files/Foto.png', size: 20 },
]

function respondWithFiles() {
	global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ results: files, total: files.length }) })
}

async function flush() {
	await new Promise((resolve) => setTimeout(resolve, 0))
}

describe('fileViewUrl', () => {
	it('fills every placeholder from the object and the file', () => {
		const url = fileViewUrl('/apps/x/{register}/{schema}/{objectId}/{fileId}', { register: 'decidiq', schema: 'agenda-item', objectId: 'a b' }, { id: 7 })
		expect(url).toMatch(/\/apps\/x\/decidiq\/agenda-item\/a%20b\/7$/)
	})

	it('is empty without a template or without a file id', () => {
		expect(fileViewUrl('', { schema: 's' }, { id: 7 })).toBe('')
		expect(fileViewUrl('   ', { schema: 's' }, { id: 7 })).toBe('')
		expect(fileViewUrl(TEMPLATE, { schema: 's' }, {})).toBe('')
		expect(fileViewUrl(TEMPLATE, { schema: 's' }, null)).toBe('')
	})
})

describe('CnFilesCard with a viewUrl', () => {
	let openSpy

	beforeEach(() => {
		openSpy = jest.spyOn(window, 'open').mockImplementation(() => null)
		respondWithFiles()
	})

	afterEach(() => {
		delete window.OCA
		jest.restoreAllMocks()
		delete global.fetch
	})

	async function mountCard(props = {}) {
		const w = shallowMount(CnFilesCard, {
			propsData: { register: 'decidiq', schema: 'agenda-item', objectId: 'item-1', ...props },
			stubs: { CnDetailCard: { template: '<div><slot /><slot name="footer" /></div>' }, CnFilePreview: true },
		})
		await flush()
		return w
	}

	it('opens the file at the host path in a new tab, not in the Viewer', async () => {
		const viewer = jest.fn()
		window.OCA = { Viewer: { open: viewer } }
		const w = await mountCard({ viewUrl: TEMPLATE })
		await w.findAll('button.cn-files-card__open').at(0).trigger('click')
		expect(viewer).not.toHaveBeenCalled()
		expect(openSpy).toHaveBeenCalledTimes(1)
		const [url, target, features] = openSpy.mock.calls[0]
		expect(url).toMatch(/\/apps\/decidiq\/api\/papers\/agenda-item\/item-1\/7\/view$/)
		expect(target).toBe('_blank')
		expect(features).toBe('noopener,noreferrer')
	})

	it('never previews in the page when the host views files', async () => {
		const w = await mountCard({ viewUrl: TEMPLATE })
		await w.findAll('button.cn-files-card__open').at(1).trigger('click')
		expect(w.vm.previewFile).toBe(null)
		expect(openSpy.mock.calls[0][0]).toMatch(/\/item-1\/8\/view$/)
	})

	it('keeps the Viewer without a viewUrl (control)', async () => {
		const viewer = jest.fn()
		window.OCA = { Viewer: { open: viewer } }
		const w = await mountCard()
		await w.findAll('button.cn-files-card__open').at(0).trigger('click')
		expect(viewer).toHaveBeenCalledWith({ path: '/admin/files/Raadsvoorstel.pdf' })
		expect(openSpy).not.toHaveBeenCalled()
	})
})

describe('CnFilesTab with a viewUrl', () => {
	let openSpy

	beforeEach(() => {
		openSpy = jest.spyOn(window, 'open').mockImplementation(() => null)
		respondWithFiles()
	})

	afterEach(() => {
		jest.restoreAllMocks()
		delete global.fetch
	})

	function mountTab(props = {}) {
		return mount(CnFilesTab, {
			propsData: { objectId: 'item-1', register: 'decidiq', schema: 'agenda-item', ...props },
		})
	}

	it('opens through the host path', () => {
		const w = mountTab({ viewUrl: TEMPLATE })
		w.vm.openFile(files[0])
		expect(openSpy).toHaveBeenCalledTimes(1)
		expect(openSpy.mock.calls[0][0]).toMatch(/\/apps\/decidiq\/api\/papers\/agenda-item\/item-1\/7\/view$/)
		w.unmount()
	})

	it('says the host views files only when a viewUrl is set', () => {
		const withHost = mountTab({ viewUrl: TEMPLATE })
		const without = mountTab()
		const blank = mountTab({ viewUrl: '  ' })
		expect(withHost.vm.hostViewsFiles).toBe(true)
		expect(without.vm.hostViewsFiles).toBe(false)
		expect(blank.vm.hostViewsFiles).toBe(false)
		withHost.unmount()
		without.unmount()
		blank.unmount()
	})

	it('draws no folder browser, even when the folder resolves', async () => {
		const w = mountTab({ viewUrl: TEMPLATE })
		await w.setData({ browserRoot: '/decidiq/item-1' })
		expect(w.findComponent({ name: 'CnFilesBrowser' }).exists()).toBe(false)
		w.unmount()
	})
})
