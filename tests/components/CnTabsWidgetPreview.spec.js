/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnTabsWidget in a widget picker's miniature (shared-widget-gallery
 * task 1.3): the strip of content.tabs[], and nothing that reaches the
 * page around it (header strip, tab address, hash, requests).
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnTabsWidget from '../../src/components/CnTabsWidget/CnTabsWidget.vue'

const content = { tabs: [{ widgetId: 'a', label: 'Overview' }, { widgetId: 'b', label: 'Documents', count: 3 }, { widgetId: 'c', label: 'Notes', countFrom: { endpoint: '/apps/x/count' } }] }

describe('CnTabsWidget preview', () => {
	afterEach(() => jest.restoreAllMocks())

	it('draws the tab labels and static counts', async () => {
		const wrapper = mount(CnTabsWidget, { props: { preview: true, content } })
		await flushPromises()
		expect(wrapper.findAll('[role="tab"]').map((tab) => tab.text())).toEqual(expect.arrayContaining([expect.stringContaining('Overview'), expect.stringContaining('Documents')]))
		expect(wrapper.find('[data-testid="cn-tabs-count"]').text()).toBe('3')
		// `preview` is a prop, not an attribute on the root.
		expect(wrapper.attributes('preview')).toBeUndefined()
	})

	it('leaves the header, the tab address, the hash and the network alone', async () => {
		const fetchSpy = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({}) }))
		const realFetch = global.fetch
		global.fetch = fetchSpy
		const publish = jest.fn(() => true)
		const claim = jest.fn()
		const report = jest.fn()
		const addListener = jest.spyOn(window, 'addEventListener')
		try {
			const wrapper = mount(CnTabsWidget, {
				props: { preview: true, content, objectId: 'x' },
				global: {
					provide: {
						cnDetailHeaderTabs: { publish },
						cnDetailTabAddress: { enabled: true, claim, report },
					},
				},
			})
			await flushPromises()
			await wrapper.findAll('[role="tab"]')[1].trigger('click')
			await flushPromises()
			expect(publish).not.toHaveBeenCalled()
			expect(claim).not.toHaveBeenCalled()
			expect(report).not.toHaveBeenCalled()
			expect(addListener.mock.calls.filter(([type]) => type === 'hashchange')).toEqual([])
			expect(fetchSpy).not.toHaveBeenCalled()
			wrapper.unmount()
		} finally {
			global.fetch = realFetch
		}
	})
})
