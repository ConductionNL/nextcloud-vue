/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnNcWidgetWidget in a widget picker's miniature (shared-widget-gallery
 * task 1.3): content.sampleItems under content.sampleTitle, no read.
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnNcWidgetWidget from '../../src/components/CnNcWidgetWidget/CnNcWidgetWidget.vue'

const sampleItems = [
	{ id: 's1', title: 'Jan de Vries shared Annual report 2026.pdf', subtitle: '2 hours ago' },
	{ id: 's2', title: 'Fatima Bakker commented on Budget.ods', subtitle: 'Yesterday' },
]

describe('CnNcWidgetWidget preview', () => {
	afterEach(() => {
		jest.restoreAllMocks()
		delete window.OCA
	})

	it('lists the sample items under the sample title without reading the items API', async () => {
		const get = jest.spyOn(axios, 'get').mockResolvedValue({ data: { ocs: { data: {} } } })
		const wrapper = mount(CnNcWidgetWidget, {
			props: { preview: true, content: { widgetId: '', sampleTitle: 'Recent activity', sampleItems } },
		})
		await flushPromises()
		expect(get).not.toHaveBeenCalled()
		expect(wrapper.find('[data-testid="cn-nc-widget-header"]').text()).toBe('Recent activity')
		expect(wrapper.findAll('.cn-nc-widget-widget__item')).toHaveLength(2)
		expect(wrapper.text()).toContain('Fatima Bakker commented on Budget.ods')
		expect(wrapper.text()).not.toContain('No widget selected')
	})

	it('does not mount a native callback in a preview', async () => {
		const callback = jest.fn()
		window.OCA = { Dashboard: { widgets: { activity: { title: 'Activity', callback } } } }
		jest.spyOn(axios, 'get').mockResolvedValue({ data: {} })
		mount(CnNcWidgetWidget, { props: { preview: true, content: { widgetId: 'activity', sampleItems } } })
		await flushPromises()
		expect(callback).not.toHaveBeenCalled()
		expect(axios.get).not.toHaveBeenCalled()
	})
})
