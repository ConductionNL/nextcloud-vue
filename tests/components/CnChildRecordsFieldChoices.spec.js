/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnChildRecordsField `addFrom.choices`: a line's variant cell offers the
 * variants of the product the line was picked from; choosing one stores its
 * code and asks the price again; a product without variants keeps the plain
 * cell; a line loaded from the server reads its product once.
 *
 * @spec openspec/changes/archive/2026-12-05-child-records-row-choices/tasks.md#task-1
 */
import axios from '@nextcloud/axios'
import { shallowMount } from '@vue/test-utils'
import CnChildRecordsField from '../../src/components/CnChildRecordsField/CnChildRecordsField.vue'
import { choicesFromSource } from '../../src/utils/childRecordResolve.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (u) => u }))

const SCHEMA = {
	required: ['product', 'quantity'],
	properties: {
		product: { type: 'string' },
		name: { type: 'string' },
		variantSku: { type: 'string', title: 'Variant' },
		quantity: { type: 'number' },
		unitPrice: { type: 'number' },
		lead: { type: 'string' },
	},
}

const SHIRT = {
	id: 'p-1',
	name: 'T-shirt',
	unitPrice: 20,
	variants: [
		{ sku: 'TS-S', name: 'Small' },
		{ sku: 'TS-L', name: 'Large', unitPrice: 22 },
		{ name: 'No code' },
		{ sku: 'TS-L', name: 'Large again' },
	],
}

const MUG = { id: 'p-2', name: 'Mug', unitPrice: 8 }

const ADD_FROM = {
	schema: 'product',
	register: 'shop',
	map: { product: '@id', name: 'name', unitPrice: 'unitPrice' },
	choices: { variantSku: { path: 'variants', value: 'sku', label: 'name' } },
	resolve: {
		url: '/apps/shop/api/products/resolve-price',
		body: { productId: '@row.product', variantSku: '@row.variantSku' },
		map: { unitPrice: 'unitPrice' },
		when: ['variantSku'],
	},
}

/**
 * Let pending promises settle.
 *
 * @return {Promise<void>}
 */
async function flush() {
	for (let i = 0; i < 5; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
	}
}

/**
 * Mount the field the way a parent with v-model would.
 *
 * @param {object[]} rows The starting rows.
 * @param {object} addFrom The addFrom config.
 * @return {Promise<object>} The wrapper.
 */
async function mountField(rows = [], addFrom = ADD_FROM) {
	axios.get.mockImplementation((url) => {
		if (url.includes('/schemas/')) {
			return Promise.resolve({ data: SCHEMA })
		}
		if (url.endsWith('/p-1')) {
			return Promise.resolve({ data: SHIRT })
		}
		return Promise.resolve({ data: { results: [] } })
	})
	axios.post.mockImplementation((url, body) => Promise.resolve({ data: { unitPrice: body.variantSku === 'TS-L' ? 22 : 20 } }))
	const w = shallowMount(CnChildRecordsField, {
		props: {
			modelValue: rows,
			config: { schema: 'lead-line', parentField: 'lead', columns: ['name', 'variantSku', 'quantity', 'unitPrice'], addFrom },
			register: 'shop',
			'onUpdate:modelValue': (value) => w.setProps({ modelValue: value }),
		},
		global: {
			stubs: {
				NcTextField: { props: ['modelValue', 'label'], template: '<input class="text" :aria-label="label" :value="modelValue" />' },
				NcButton: { template: '<button><slot /></button>' },
				NcLoadingIcon: true,
				CnSearchSelect: {
					props: ['options', 'inputLabel', 'modelValue'],
					emits: ['update:modelValue'],
					template: '<div class="pick" :data-label="inputLabel">{{ (options || []).map(o => o.label).join(",") }}</div>',
				},
			},
		},
	})
	await flush()
	return w
}

/**
 * The variant cell's select of the first row, or undefined.
 *
 * @param {object} w The wrapper.
 * @return {object|undefined}
 */
function variantSelect(w) {
	return w.findAllComponents({ name: 'CnSearchSelect' }).find((c) => c.props('inputLabel') === 'Variant 1')
}

beforeEach(() => {
	jest.clearAllMocks()
})

describe('choicesFromSource', () => {
	it('offers each value once, labelled, and leaves entries without a value out', () => {
		expect(choicesFromSource(SHIRT, ADD_FROM.choices.variantSku)).toEqual([
			{ id: 'TS-S', label: 'Small' },
			{ id: 'TS-L', label: 'Large' },
		])
	})

	it('labels an entry by its value without a label key, and offers nothing without the list', () => {
		expect(choicesFromSource({ variants: [{ sku: 'A' }] }, { path: 'variants', value: 'sku', label: 'name' })).toEqual([{ id: 'A', label: 'A' }])
		expect(choicesFromSource(MUG, ADD_FROM.choices.variantSku)).toEqual([])
		expect(choicesFromSource(null, ADD_FROM.choices.variantSku)).toEqual([])
		expect(choicesFromSource({ a: { b: [{ v: 1 }] } }, { path: 'a.b', value: 'v' })).toEqual([{ id: '1', label: '1' }])
	})
})

describe('CnChildRecordsField addFrom.choices', () => {
	it('offers the picked product\'s variants on the line, and choosing one asks the price again', async () => {
		const w = await mountField()
		await w.vm.addSourceRow(SHIRT)
		await flush()

		const select = variantSelect(w)
		expect(select).toBeTruthy()
		expect(select.props('options')).toEqual([{ id: 'TS-S', label: 'Small' }, { id: 'TS-L', label: 'Large' }])

		jest.useFakeTimers()
		try {
			select.vm.$emit('update:modelValue', 'TS-L')
			await w.vm.$nextTick()
			jest.advanceTimersByTime(400)
		} finally {
			jest.useRealTimers()
		}
		await flush()

		expect(w.props('modelValue')[0]).toMatchObject({ product: 'p-1', variantSku: 'TS-L', unitPrice: 22 })
		expect(axios.post).toHaveBeenLastCalledWith('/apps/shop/api/products/resolve-price', { productId: 'p-1', variantSku: 'TS-L' })
	})

	it('keeps the plain cell for a product without variants', async () => {
		const w = await mountField()
		await w.vm.addSourceRow(MUG)
		await flush()

		expect(variantSelect(w)).toBeUndefined()
	})

	it('reads the product of a loaded line once, then offers its variants', async () => {
		const w = await mountField([{ product: 'p-1', name: 'T-shirt', quantity: 1, unitPrice: 20 }], { ...ADD_FROM, resolve: undefined })
		await w.setProps({ modelValue: [{ product: 'p-1', name: 'T-shirt', quantity: 2, unitPrice: 20 }] })
		await flush()

		const productReads = axios.get.mock.calls.filter(([url]) => url.endsWith('/objects/shop/product/p-1'))
		expect(productReads).toHaveLength(1)
		expect(variantSelect(w).props('options')).toHaveLength(2)
	})

	it('draws no select without choices', async () => {
		const w = await mountField([], { ...ADD_FROM, choices: undefined, resolve: undefined })
		await w.vm.addSourceRow(SHIRT)
		await flush()

		expect(variantSelect(w)).toBeUndefined()
	})
})
