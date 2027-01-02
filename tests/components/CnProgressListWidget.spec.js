/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnProgressListWidget — one progress bar per row of an endpoint array.
 *
 * @spec openspec/changes/progress-list-widget/specs/progress-list-widget/spec.md
 */
const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a), post: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (url) => `/index.php${url}` }))

import { flushPromises, mount } from '@vue/test-utils'
import CnProgressListWidget from '../../src/components/CnProgressListWidget/CnProgressListWidget.vue'
import { invalidateEndpointSourceCache } from '../../src/composables/useEndpointSource.js'

const SOURCE = { url: '/apps/stackiq/api/data-quality' }
const CnProgressBar = { name: 'CnProgressBar', props: ['items'], template: '<div class="bars" />' }

/**
 * @param {object} content The widget content.
 * @return {Promise<object>} The mounted widget.
 */
async function mountList(content) {
	const wrapper = mount(CnProgressListWidget, { props: { content }, global: { stubs: { CnProgressBar } } })
	await flushPromises()
	return wrapper
}

describe('CnProgressListWidget', () => {
	beforeEach(() => {
		mockGet.mockReset()
		invalidateEndpointSourceCache()
	})

	it('draws one item per row, reading the fields by dot-path', async () => {
		mockGet.mockResolvedValue({ data: [
			{ name: 'Applications', stats: { filled: 8, all: 10 } },
			{ name: 'Modules', stats: { filled: 1, all: 4 } },
		] })
		const wrapper = await mountList({ endpointSource: SOURCE, labelField: 'name', countField: 'stats.filled', totalField: 'stats.all' })
		const items = wrapper.findComponent({ name: 'CnProgressBar' }).props('items')
		expect(items.map(({ label, count, total }) => [label, count, total])).toEqual([['Applications', 8, 10], ['Modules', 1, 4]])
	})

	it('fills {field} tokens of the label template from the row', async () => {
		mockGet.mockResolvedValue({ data: [{ type: 'Server', owner: 'IT', done: 3 }] })
		const wrapper = await mountList({ endpointSource: SOURCE, label: '{type} ({owner})', countField: 'done' })
		expect(wrapper.findComponent({ name: 'CnProgressBar' }).props('items')[0].label).toBe('Server (IT)')
	})

	it('sends one request for the endpoint', async () => {
		mockGet.mockResolvedValue({ data: [{ label: 'A', count: 1 }] })
		await mountList({ endpointSource: SOURCE, labelField: 'label', countField: 'count' })
		expect(mockGet).toHaveBeenCalledTimes(1)
	})

	it('shares one request between sibling widgets of the same endpoint', async () => {
		mockGet.mockResolvedValue({ data: [{ label: 'A', count: 1 }] })
		const content = { endpointSource: SOURCE, labelField: 'label', countField: 'count' }
		const first = mount(CnProgressListWidget, { props: { content }, global: { stubs: { CnProgressBar } } })
		const second = mount(CnProgressListWidget, { props: { content: { ...content } }, global: { stubs: { CnProgressBar } } })
		await flushPromises()
		expect(mockGet).toHaveBeenCalledTimes(1)
		expect(first.findComponent({ name: 'CnProgressBar' }).props('items')).toHaveLength(1)
		expect(second.findComponent({ name: 'CnProgressBar' }).props('items')).toHaveLength(1)
	})

	it('shows the empty text for an empty answer and no bars', async () => {
		mockGet.mockResolvedValue({ data: [] })
		const wrapper = await mountList({ endpointSource: SOURCE, labelField: 'label', countField: 'count', emptyText: 'No data yet.' })
		expect(wrapper.findComponent({ name: 'CnProgressBar' }).exists()).toBe(false)
		expect(wrapper.text()).toContain('No data yet.')
	})

	it('shows the error and no bars when the request fails', async () => {
		mockGet.mockRejectedValue(new Error('down'))
		const wrapper = await mountList({ endpointSource: SOURCE, labelField: 'label', countField: 'count' })
		expect(wrapper.findComponent({ name: 'CnProgressBar' }).exists()).toBe(false)
		expect(wrapper.find('.cn-progress-list-widget__state--error').exists()).toBe(true)
	})
})
