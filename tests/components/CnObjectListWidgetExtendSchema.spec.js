/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * #1132: a dotted column into an `extend`-inlined reference
 * (`informatieobject.direction` with `extend: ['informatieobject']`) takes the
 * reference's own schema property, so its enum labels, format and title reach
 * the column instead of the stored code.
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

const LINK = {
	slug: 'zaakinformatieobject',
	properties: {
		title: { type: 'string', title: 'Title' },
		informatieobject: { type: 'string', $ref: '#/components/schemas/InformatieObject' },
	},
}
const DOCUMENT = {
	slug: 'informatie-object',
	properties: {
		direction: { type: 'string', title: 'Direction', enum: ['incoming', 'outgoing'], 'x-enum-labels': { incoming: 'Incoming', outgoing: 'Outgoing' } },
		receivedOn: { type: 'string', format: 'date', title: 'Received on' },
	},
}

let schemas
const flush = async () => {
	for (let i = 0; i < 6; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
	}
}
const schemaCalls = () => axios.get.mock.calls.filter(([url]) => String(url).includes('/api/schemas/'))

function mountWidget(content) {
	return shallowMount(CnObjectListWidget, {
		propsData: { content },
		stubs: { CnDataTable: true },
	})
}

beforeEach(() => {
	schemas = { zaakinformatieobject: LINK, 'informatie-object': DOCUMENT }
	axios.get.mockReset()
	axios.get.mockImplementation((url) => {
		const match = String(url).match(/\/api\/schemas\/([^/?]+)$/)
		if (match) {
			const found = schemas[decodeURIComponent(match[1])]
			return found ? Promise.resolve({ data: found }) : Promise.reject(new Error('404'))
		}
		return Promise.resolve({ data: { results: [], total: 0 } })
	})
})

describe('CnObjectListWidget — dotted extend columns read the reference schema (#1132)', () => {
	it('gives a dotted column the reference property\'s enum labels, format and title', async () => {
		const w = mountWidget({
			register: 'zaken',
			schema: 'zaakinformatieobject',
			extend: ['informatieobject'],
			columns: ['informatieobject.direction', { key: 'informatieobject.receivedOn', label: 'Received' }],
		})
		await flush()

		const [direction, received] = w.vm.resolvedColumns
		expect(direction.label).toBe('Direction')
		expect(direction.enum).toEqual(['incoming', 'outgoing'])
		expect(direction.enumLabels).toEqual({ incoming: 'Incoming', outgoing: 'Outgoing' })
		expect(received.label).toBe('Received')
		expect(received.format).toBe('date')
		const urls = schemaCalls().map(([url]) => url)
		expect(urls).toContain('/index.php/apps/openregister/api/schemas/informatie-object')
	})

	it('falls back to the bare schema lookup when the list register does not hold the reference', async () => {
		axios.get.mockImplementation((url, options) => {
			const match = String(url).match(/\/api\/schemas\/([^/?]+)$/)
			if (match) {
				const slug = decodeURIComponent(match[1])
				if (slug === 'informatie-object' && options && options.params && options.params.register) {
					return Promise.reject(new Error('404'))
				}
				return Promise.resolve({ data: schemas[slug] })
			}
			return Promise.resolve({ data: { results: [], total: 0 } })
		})
		const w = mountWidget({ register: 'zaken', schema: 'zaakinformatieobject', extend: ['informatieobject'], columns: ['informatieobject.direction'] })
		await flush()

		expect(w.vm.resolvedColumns[0].enumLabels).toEqual({ incoming: 'Incoming', outgoing: 'Outgoing' })
	})

	it('reads no reference schema for a dotted column outside `extend`', async () => {
		const w = mountWidget({ register: 'zaken', schema: 'zaakinformatieobject', columns: [{ key: 'informatieobject.direction', label: 'Direction' }] })
		await flush()

		expect(schemaCalls()).toHaveLength(0)
		expect(w.vm.resolvedColumns[0].enum).toBeUndefined()
	})

	it('keeps a column\'s own enum over the reference schema', async () => {
		const w = mountWidget({
			register: 'zaken',
			schema: 'zaakinformatieobject',
			extend: ['informatieobject'],
			columns: [{ key: 'informatieobject.direction', label: 'Way', enum: ['in'], enumLabels: { in: 'In' } }],
		})
		await flush()

		expect(w.vm.resolvedColumns[0].enumLabels).toEqual({ in: 'In' })
		expect(w.vm.resolvedColumns[0].label).toBe('Way')
	})
})
