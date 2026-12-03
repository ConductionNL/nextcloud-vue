/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `content.summary` says a sentence with live counts under the greeting
 * ("Vandaag staan er 7 zaken op jouw naam ..."): each `{name}` becomes its
 * count in its `one` or `other` form, and the line shows only once every
 * count has been read.
 *
 * @spec openspec/changes/header-widget-summary-counts/specs/header-widget-summary-counts/spec.md#requirement-a-greeting-header-can-say-a-sentence-with-live-counts
 */
jest.mock('../../src/utils/batchedListCount.js', () => ({ sharedListTotal: jest.fn() }))

import { flushPromises, mount } from '@vue/test-utils'
import CnHeaderWidget from '../../src/components/CnHeaderWidget/CnHeaderWidget.vue'
import { sharedListTotal } from '../../src/utils/batchedListCount.js'

const SUMMARY = '[data-testid="cn-header-widget-summary"]'

const CONTENT = {
	greeting: true,
	summary: {
		text: 'Vandaag {cases} op jouw naam en {deadlines} deze week af.',
		counts: {
			cases: { register: 'dossiq', schema: 'case', filter: { assignee: '@me' }, one: 'staat er {n} zaak', other: 'staan er {n} zaken' },
			deadlines: { register: 'dossiq', schema: 'case', filter: { 'deadline[lte]': '@today+7d' }, one: 'loopt {n} termijn', other: 'lopen {n} termijnen' },
		},
	},
}

function mountWidget(content) {
	return mount(CnHeaderWidget, {
		propsData: { content },
		global: { mocks: { $route: { name: 'Start' } } },
	})
}

describe('CnHeaderWidget — summary sentence', () => {
	beforeEach(() => sharedListTotal.mockReset())

	it('says nothing without a summary', async () => {
		const wrapper = mountWidget({ greeting: true })
		await flushPromises()
		expect(wrapper.find(SUMMARY).exists()).toBe(false)
		expect(sharedListTotal).not.toHaveBeenCalled()
	})

	it('fills each count in its one or other form', async () => {
		sharedListTotal.mockImplementation((register, schema, filter) => Promise.resolve(filter.assignee ? 7 : 1))
		const wrapper = mountWidget(CONTENT)
		await flushPromises()
		expect(sharedListTotal).toHaveBeenCalledWith('dossiq', 'case', { assignee: '@me' }, {})
		expect(wrapper.find(SUMMARY).text()).toBe('Vandaag staan er 7 zaken op jouw naam en loopt 1 termijn deze week af.')
	})

	it('falls back to the bare number without forms', async () => {
		sharedListTotal.mockResolvedValue(3)
		const wrapper = mountWidget({ greeting: true, summary: { text: '{open} open', counts: { open: { register: 'r', schema: 's' } } } })
		await flushPromises()
		expect(wrapper.find(SUMMARY).text()).toBe('3 open')
	})

	it('leaves the sentence out when a count fails', async () => {
		sharedListTotal.mockImplementation((register, schema, filter) => (filter.assignee ? Promise.resolve(7) : Promise.reject(new Error('down'))))
		const wrapper = mountWidget(CONTENT)
		await flushPromises()
		expect(wrapper.find(SUMMARY).exists()).toBe(false)
	})

	it('leaves the sentence out when a count has no number', async () => {
		sharedListTotal.mockResolvedValue(null)
		const wrapper = mountWidget(CONTENT)
		await flushPromises()
		expect(wrapper.find(SUMMARY).exists()).toBe(false)
	})
})
