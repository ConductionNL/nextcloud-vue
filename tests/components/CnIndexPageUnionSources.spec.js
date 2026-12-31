/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An index page with `sources` shows the rows of every schema in one list
 * with a type column, and the type filter narrows them.
 *
 * @spec openspec/changes/multi-source-index-timeline/specs/index-sources/spec.md#requirement-an-index-page-can-list-the-union-of-several-schemas
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: jest.fn((path) => `/index.php${path}`) }))

const axios = require('@nextcloud/axios').default
const { flushPromises, mount } = require('@vue/test-utils')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

const ROWS = {
	email: [{ id: 'e1', title: 'Invoice', received: '2026-10-02' }, { id: 'e2', title: 'Order', received: '2026-10-04' }],
	letter: [{ id: 'l1', title: 'Notice', received: '2026-10-03' }],
}

function mountPage() {
	axios.get.mockImplementation((url) => Promise.resolve({ data: { results: ROWS[url.split('/').pop()] || [] } }))
	return mount(CnIndexPage, {
		props: {
			title: 'Post',
			register: 'mail',
			sources: [{ schema: 'email', label: 'E-mail' }, { schema: 'letter', label: 'Letter' }],
			columns: [{ key: 'title', label: 'Title' }, { key: 'received', label: 'Received' }],
			sortKey: 'received',
			sortOrder: 'desc',
		},
	})
}

describe('CnIndexPage sources', () => {
	beforeEach(() => axios.get.mockReset())

	it('reads every source and lists their rows together with a type column', async () => {
		const wrapper = mountPage()
		await flushPromises()
		expect(axios.get.mock.calls.map(([url]) => url)).toEqual(expect.arrayContaining([
			'/index.php/apps/openregister/api/objects/mail/email',
			'/index.php/apps/openregister/api/objects/mail/letter',
		]))
		expect(wrapper.vm.effectiveObjects.map((row) => row.id)).toEqual(['e2', 'l1', 'e1'])
		expect(wrapper.vm.renderedColumns[0].key).toBe('_sourceType')
	})

	it('narrows the list to the type the filter chooses', async () => {
		const wrapper = mountPage()
		await flushPromises()
		await wrapper.find('[data-testid="cn-index-page-union-type-Letter"]').trigger('click')
		expect(wrapper.vm.effectiveObjects.map((row) => row.id)).toEqual(['l1'])
	})

	it('lists the source of the tab the user switches to', async () => {
		axios.get.mockImplementation((url) => Promise.resolve({ data: { results: ROWS[url.split('/').pop()] || [] } }))
		const wrapper = mount(CnIndexPage, {
			props: {
				title: 'Post',
				register: 'mail',
				quickFilters: [{ id: 'mail', label: 'Mail', schema: 'email' }, { id: 'post', label: 'Post', schema: 'letter', columns: [{ key: 'title', label: 'Subject' }, 'received'] }],
				columns: [{ key: 'title', label: 'Title' }],
			},
		})
		await flushPromises()
		expect(wrapper.vm.effectiveObjects.map((row) => row.id)).toEqual(['e1', 'e2'])
		wrapper.vm.activeQuickFilterIndex = 1
		await flushPromises()
		expect(wrapper.vm.effectiveObjects.map((row) => row.id)).toEqual(['l1'])
		expect(wrapper.vm.renderedColumns.map((col) => col.key)).toEqual(['_sourceType', 'title', 'received'])
		expect(wrapper.vm.renderedColumns[1].label).toBe('Subject')
	})

	it('asks each source for its first rows in the page sort', async () => {
		mountPage()
		await flushPromises()
		expect(axios.get.mock.calls.map(([, options]) => options.params)).toEqual([
			{ _limit: 50, '_order[received]': 'desc' },
			{ _limit: 50, '_order[received]': 'desc' },
		])
	})

	it('reads every source again on refresh', async () => {
		const wrapper = mountPage()
		await flushPromises()
		ROWS.letter.push({ id: 'l2', title: 'Reminder', received: '2026-10-05' })
		try {
			await wrapper.vm.onRefreshEvent()
			await flushPromises()
			expect(axios.get).toHaveBeenCalledTimes(4)
			expect(wrapper.vm.effectiveObjects.map((row) => row.id)).toEqual(['l2', 'e2', 'l1', 'e1'])
		} finally {
			ROWS.letter.pop()
		}
	})

	it('drops the type column on a tab without its own source', async () => {
		axios.get.mockImplementation((url) => Promise.resolve({ data: { results: ROWS[url.split('/').pop()] || [] } }))
		const wrapper = mount(CnIndexPage, {
			props: {
				title: 'Post',
				register: 'mail',
				quickFilters: [{ id: 'mail', label: 'Mail', schema: 'email' }, { id: 'open', label: 'Open', filter: { status: 'open' } }],
				columns: [{ key: 'title', label: 'Title' }],
			},
		})
		await flushPromises()
		expect(wrapper.vm.renderedColumns[0].key).toBe('_sourceType')
		wrapper.vm.activeQuickFilterIndex = 1
		await flushPromises()
		expect(wrapper.vm.renderedColumns.map((col) => col.key)).toEqual(['title'])
		expect(wrapper.find('[data-testid="cn-index-page-union-types"]').exists()).toBe(false)
	})
})
