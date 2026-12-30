/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnStagesWidget in a widget picker's miniature (shared-widget-gallery
 * task 1.3): the declared stages at content.sampleRecord's stage,
 * read-only, with no request.
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnStagesWidget from '../../src/components/CnStagesWidget/CnStagesWidget.vue'

const stages = [{ id: 'received', label: 'Received' }, { id: 'assessment', label: 'Assessment' }, { id: 'closed', label: 'Closed', final: true }]

describe('CnStagesWidget preview', () => {
	afterEach(() => jest.restoreAllMocks())

	it('draws the declared stages from the sample record', async () => {
		const wrapper = mount(CnStagesWidget, {
			props: { preview: true, content: { currentField: 'status', stages, sampleRecord: { status: 'assessment' } } },
		})
		await flushPromises()
		expect(wrapper.text()).toContain('Received')
		expect(wrapper.text()).toContain('Assessment')
		expect(wrapper.vm.record).toEqual({ status: 'assessment' })
		expect(wrapper.vm.transition).toBe(null)
	})

	it('ignores a bound record, a transition and every source in preview', async () => {
		const requests = []
		for (const verb of ['get', 'request'].filter((v) => typeof axios[v] === 'function')) {
			jest.spyOn(axios, verb).mockImplementation((url) => {
				requests.push(String(url))
				return Promise.resolve({ data: {} })
			})
		}
		const wrapper = mount(CnStagesWidget, {
			props: {
				preview: true,
				objectData: { id: 'x', status: 'closed' },
				objectId: 'x',
				content: {
					currentField: 'status',
					stages,
					stagesEndpoint: { url: '/apps/x/stages' },
					datesSource: { url: '/apps/x/dates' },
					stagesSource: { register: 'r', schema: 's' },
					transition: { kind: 'lifecycle' },
					sampleRecord: { status: 'received' },
				},
			},
		})
		await flushPromises()
		expect(wrapper.vm.record).toEqual({ status: 'received' })
		expect(requests).toEqual([])
	})
})
