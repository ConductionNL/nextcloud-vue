/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Lists on one page that need the same schema share the read in flight:
 * pipelinq's Sales dashboard read schemas/ticket three times at once, one per
 * list widget.
 */

jest.mock('@nextcloud/router', () => ({
	generateUrl: (path, params = {}) => {
		let out = path
		for (const [key, value] of Object.entries(params)) {
			out = out.replace(`{${key}}`, encodeURIComponent(value))
		}
		return `/index.php${out}`
	},
}))
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn(), delete: jest.fn() },
}))

const { shallowMount } = require('@vue/test-utils')
const axios = jest.requireMock('@nextcloud/axios').default
const CnObjectListWidget = require('../../src/components/CnObjectListWidget/CnObjectListWidget.vue').default

const TICKET = { id: 9, slug: 'ticket', properties: { title: { type: 'string', title: 'Title' } } }

function widget() {
	return shallowMount(CnObjectListWidget, {
		propsData: { content: { register: 'pipelinq', schema: 'ticket', columns: ['title'] } },
		stubs: { CnDataTable: true },
	}).vm
}

describe('CnObjectListWidget: one schema read for lists that ask together', () => {
	beforeEach(() => {
		axios.get.mockReset()
	})

	it('sends one request for three lists of the same schema', async () => {
		let answer = null
		axios.get.mockImplementation((url) => {
			if (!url.includes('/schemas/')) {
				return Promise.resolve({ data: { results: [] } })
			}
			return new Promise((resolve) => {
				answer = resolve
			})
		})
		const lists = [widget(), widget(), widget()]
		const reads = lists.map((vm) => vm.fetchSchema({ register: 'pipelinq', schema: 'ticket' }))
		for (let i = 0; i < 50 && answer === null; i++) {
			await new Promise((resolve) => setTimeout(resolve, 0))
		}
		answer({ data: TICKET })
		await expect(Promise.all(reads)).resolves.toEqual([TICKET, TICKET, TICKET])
		const schemaCalls = axios.get.mock.calls.filter(([url]) => url.includes('/schemas/'))
		expect(schemaCalls).toHaveLength(1)
		expect(schemaCalls[0][1]).toEqual({ params: { register: 'pipelinq' } })
	})

	it('reads again once the shared read has settled, and keeps registers apart', async () => {
		axios.get.mockImplementation((url) => Promise.resolve({ data: url.includes('/schemas/') ? TICKET : { results: [] } }))
		const vm = widget()
		await new Promise((resolve) => setTimeout(resolve, 0))
		axios.get.mockClear()
		await vm.fetchSchema({ register: 'pipelinq', schema: 'ticket' })
		await vm.fetchSchema({ register: 'pipelinq', schema: 'ticket' })
		await vm.fetchSchema({ register: 'other', schema: 'ticket' })
		expect(axios.get.mock.calls.filter(([url]) => url.includes('/schemas/'))).toHaveLength(3)
	})

	it('lets a failed read fail every list that shared it, and the next one asks again', async () => {
		let schemaReads = 0
		axios.get.mockImplementation((url) => {
			if (!url.includes('/schemas/')) {
				return Promise.resolve({ data: { results: [] } })
			}
			schemaReads++
			return schemaReads === 1 ? Promise.reject(new Error('503')) : Promise.resolve({ data: TICKET })
		})
		const vm = widget()
		await expect(Promise.all([
			vm.fetchSchema({ register: 'pipelinq', schema: 'ticket' }),
			vm.fetchSchema({ register: 'pipelinq', schema: 'ticket' }),
		])).rejects.toThrow('503')
		await expect(vm.fetchSchema({ register: 'pipelinq', schema: 'ticket' })).resolves.toEqual(TICKET)
		expect(schemaReads).toBe(2)
	})
})
