/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An endpoint index pages when its `sourceConfig` says `pages: true`: the page
 * sends `limit` and `offset`, reads the total at `totalPath`, and the pager
 * asks for the next page (openregister's duplicate candidates, 20 a page).
 *
 * @spec openspec/changes/index-endpoint-source-pages/specs/index-page/spec.md#requirement-an-endpoint-index-can-page
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: jest.fn((path) => `/index.php${path}`) }))

const axios = require('@nextcloud/axios').default
const { flushPromises, mount } = require('@vue/test-utils')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default
const { resolveIndexSource } = require('../../src/composables/indexSources.js')

const PAIRS = [
	{ id: 'a:b', objectA: 'a', objectB: 'b' },
	{ id: 'c:d', objectA: 'c', objectB: 'd' },
	{ id: 'e:f', objectA: 'e', objectB: 'f' },
]

function answerPages() {
	axios.get.mockImplementation((url, { params }) => {
		const offset = Number(params.offset) || 0
		const limit = Number(params.limit) || 20
		return Promise.resolve({ data: { items: PAIRS.slice(offset, offset + limit), total: PAIRS.length } })
	})
}

function mountPage(sourceConfig) {
	return mount(CnIndexPage, {
		props: {
			title: 'Duplicate candidates',
			entitySource: 'endpoint',
			sourceConfig: { url: '/apps/openregister/api/objects/duplicates/people/person', rowsPath: 'items', totalPath: 'total', ...sourceConfig },
			columns: [{ key: 'objectA', label: 'Object A' }],
		},
	})
}

describe('an endpoint index that pages', () => {
	beforeEach(() => axios.get.mockReset())

	it('is a paging source only when the config asks for it', () => {
		expect(resolveIndexSource('endpoint', { url: '/x', pages: true }).pages).toBe(true)
		expect(resolveIndexSource('endpoint', { url: '/x' }).pages).toBe(false)
	})

	it('sends limit and offset, and the pager reads the next page', async () => {
		answerPages()
		const wrapper = mountPage({ pages: true, limit: 2 })
		await flushPromises()
		expect(axios.get.mock.calls[0][1].params).toEqual({ limit: 2, offset: 0 })
		expect(wrapper.vm.effectiveObjects.map((row) => row.id)).toEqual(['a:b', 'c:d'])

		wrapper.vm.onPageEvent(2)
		await flushPromises()
		expect(axios.get.mock.calls.at(-1)[1].params).toEqual({ limit: 2, offset: 2 })
		expect(wrapper.vm.effectiveObjects.map((row) => row.id)).toEqual(['e:f'])
	})

	it('sends no paging and no pages key without pages: true', async () => {
		answerPages()
		mountPage({ limit: 200 })
		await flushPromises()
		expect(axios.get.mock.calls[0][1].params).toEqual({ limit: 200 })
	})
})
