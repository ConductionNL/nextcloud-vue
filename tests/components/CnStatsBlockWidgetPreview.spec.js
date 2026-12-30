/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnStatsBlockWidget in a widget picker's miniature (shared-widget-gallery
 * task 1.3): it draws content.sampleValue under content.title and asks
 * nothing of OpenRegister.
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnStatsBlockWidget from '../../src/components/CnStatsBlockWidget/CnStatsBlockWidget.vue'

describe('CnStatsBlockWidget preview', () => {
	afterEach(() => jest.restoreAllMocks())

	it('draws the sample number and title', async () => {
		const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
		const wrapper = mount(CnStatsBlockWidget, {
			props: { preview: true, content: { title: 'Open cases', props: { countLabel: 'cases' }, sampleValue: 42 } },
		})
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-stats-block-preview"]').exists()).toBe(true)
		expect(wrapper.text()).toContain('Open cases')
		expect(wrapper.text()).toContain('42')
		// No "exactly one of dataSource / entries" error: a preview has neither.
		expect(errorSpy).not.toHaveBeenCalled()
	})

	it('sends no request in preview, even with a data source', async () => {
		const get = jest.spyOn(axios, 'get').mockResolvedValue({ data: {} })
		mount(CnStatsBlockWidget, {
			props: { preview: true, dataSource: { register: 'r', schema: 's' }, content: { title: 'X', sampleValue: 3 } },
		})
		await flushPromises()
		expect(get).not.toHaveBeenCalled()
	})
})
