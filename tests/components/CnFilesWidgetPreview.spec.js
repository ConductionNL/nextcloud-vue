/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnFilesWidget in a widget picker's miniature (shared-widget-gallery task
 * 1.3): content.sampleItems listed, no read, no thumbnail.
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnFilesWidget from '../../src/components/CnFilesWidget/CnFilesWidget.vue'

const sampleItems = [
	{ fileId: -1, name: 'Projects', isFolder: true },
	{ fileId: -2, name: 'Annual report 2026.pdf', mimeType: 'application/pdf', size: 482000 },
]

describe('CnFilesWidget preview', () => {
	afterEach(() => jest.restoreAllMocks())

	it('lists the sample items without reading a folder', async () => {
		const get = jest.spyOn(axios, 'get').mockResolvedValue({ data: { items: [] } })
		const wrapper = mount(CnFilesWidget, {
			props: { preview: true, placement: { id: 7 }, content: { folderPath: '/', showThumbnails: false, sampleItems } },
		})
		await flushPromises()
		expect(get).not.toHaveBeenCalled()
		expect(wrapper.text()).toContain('Projects')
		expect(wrapper.text()).toContain('Annual report 2026.pdf')
		expect(wrapper.find('img').exists()).toBe(false)
	})

	it('lists nothing and reads nothing for a bound object in a preview', async () => {
		const get = jest.spyOn(axios, 'get').mockResolvedValue({ data: { results: [] } })
		const wrapper = mount(CnFilesWidget, {
			props: { preview: true, register: 'r', schema: 's', objectId: 'abc', content: {} },
		})
		await flushPromises()
		expect(get).not.toHaveBeenCalled()
		expect(wrapper.vm.items).toEqual([])
	})
})
