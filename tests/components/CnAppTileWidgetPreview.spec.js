/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnAppTileWidget in a widget picker's miniature (shared-widget-gallery
 * task 1.3): content.sampleApp with content.sampleCount, no request.
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnAppTileWidget from '../../src/components/CnAppTileWidget/CnAppTileWidget.vue'

describe('CnAppTileWidget preview', () => {
	afterEach(() => jest.restoreAllMocks())

	it('draws the sample app and count without reading anything', async () => {
		const get = jest.spyOn(axios, 'get').mockResolvedValue({ data: {} })
		const wrapper = mount(CnAppTileWidget, {
			props: { preview: true, content: { appId: 'files', countSource: { register: 'r', schema: 's' }, sampleApp: { id: 'files', label: 'Files', href: '#', icon: '' }, sampleCount: 3 } },
		})
		await flushPromises()
		expect(get).not.toHaveBeenCalled()
		expect(wrapper.html()).toContain('Files')
		expect(wrapper.vm.count).toBe(3)
		expect(wrapper.find('[data-testid="cn-app-tile-widget-missing"]').exists()).toBe(false)
	})

	it('says the app is missing when the sample names none', async () => {
		jest.spyOn(axios, 'get').mockResolvedValue({ data: {} })
		const wrapper = mount(CnAppTileWidget, { props: { preview: true, content: { appId: 'files' } } })
		await flushPromises()
		expect(axios.get).not.toHaveBeenCalled()
		expect(wrapper.find('[data-testid="cn-app-tile-widget-missing"]').exists()).toBe(true)
	})
})
