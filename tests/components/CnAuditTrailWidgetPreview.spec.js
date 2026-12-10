/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnAuditTrailWidget in a widget picker's miniature (shared-widget-gallery
 * task 1.3): content.sampleEntries through CnAuditTrailCard, no read.
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnAuditTrailWidget from '../../src/components/CnAuditTrailWidget/CnAuditTrailWidget.vue'
import CnAuditTrailCard from '../../src/components/CnAuditTrailCard/CnAuditTrailCard.vue'

const sampleEntries = [
	{ id: 's1', action: 'update', actorDisplayName: 'Jan de Vries', created: '2026-10-02T09:15:00Z' },
	{ id: 's2', action: 'create', actorDisplayName: 'Fatima Bakker', created: '2026-09-27T08:05:00Z' },
]

describe('CnAuditTrailWidget preview', () => {
	let realFetch
	beforeEach(() => {
		realFetch = global.fetch
		global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ results: [] }) }))
	})
	afterEach(() => {
		global.fetch = realFetch
		jest.restoreAllMocks()
	})

	it('draws the sample entries without reading the trail, even with an object in the content', async () => {
		const get = jest.spyOn(axios, 'get').mockResolvedValue({ data: {} })
		const wrapper = mount(CnAuditTrailWidget, {
			props: { preview: true, content: { title: 'History', register: 'r', schema: 's', objectId: 'abc', sampleEntries } },
		})
		await flushPromises()
		expect(global.fetch).not.toHaveBeenCalled()
		expect(get).not.toHaveBeenCalled()
		const card = wrapper.findComponent(CnAuditTrailCard)
		expect(card.exists()).toBe(true)
		expect(card.props('sampleEntries')).toEqual(sampleEntries)
		expect(wrapper.text()).toContain('History')
		expect(wrapper.text()).toContain('Jan de Vries')
		expect(wrapper.text()).toContain('Fatima Bakker')
	})

	it('reads the trail as before outside a preview', async () => {
		const wrapper = mount(CnAuditTrailWidget, { props: { content: { register: 'r', schema: 's', objectId: 'abc', sampleEntries } } })
		await flushPromises()
		expect(global.fetch).toHaveBeenCalled()
		expect(wrapper.findComponent(CnAuditTrailCard).props('sampleEntries')).toBeNull()
	})
})
