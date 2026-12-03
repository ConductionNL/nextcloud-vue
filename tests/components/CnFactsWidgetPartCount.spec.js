/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A part of a facts row can count a related list, so one row holds two
 * counts: board DqTender's "Eigen verklaringen (UEA)" card reads "Ontvangen
 * 5 van 5 inschrijvers, ondertekend".
 *
 * @spec openspec/changes/facts-part-count/specs/facts-widget/spec.md#requirement-a-facts-part-can-count-a-related-list
 */
jest.mock('../../src/utils/fetchFilterCounts.js', () => ({
	__esModule: true,
	...jest.requireActual('../../src/utils/fetchFilterCounts.js'),
	fetchListTotal: jest.fn(),
}))

const { mount } = require('@vue/test-utils')
const { fetchListTotal } = require('../../src/utils/fetchFilterCounts.js')
const CnFactsWidget = require('../../src/components/CnFactsWidget/CnFactsWidget.vue').default

const CASE = { id: 'case-1', title: 'Groenonderhoud' }
const SIGNED = { register: 'dossiq', schema: 'bid', filter: { case: '@objectId', selfDeclaration: 'signed' } }
const ALL = { register: 'dossiq', schema: 'bid', filter: { case: '@objectId' } }
const RECEIVED = {
	label: 'Received',
	parts: [{ countFrom: SIGNED }, { text: 'of' }, { countFrom: ALL, phrase: '{n} tenderers, signed' }],
	separator: ' ',
}

async function flush() {
	for (let i = 0; i < 5; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
	}
}

function mountFacts(fields) {
	return mount(CnFactsWidget, {
		propsData: { objectData: CASE, objectId: 'case-1', content: { fields } },
		provide: { cnTranslate: (s) => s },
		stubs: { NcLoadingIcon: true },
	})
}

describe('CnFactsWidget part countFrom', () => {
	beforeEach(() => fetchListTotal.mockReset())

	it('writes both counts in one row, each list counted once with its filter', async () => {
		fetchListTotal.mockImplementation((register, schema, filter) => Promise.resolve(filter.selfDeclaration === 'signed' ? 4 : 5))
		const w = mountFacts([RECEIVED, { label: 'Again', parts: [{ countFrom: ALL }] }])
		await flush()
		expect(fetchListTotal).toHaveBeenCalledTimes(2)
		expect(fetchListTotal).toHaveBeenCalledWith('dossiq', 'bid', SIGNED.filter, expect.objectContaining({ objectId: 'case-1' }))
		expect(w.text()).toContain('Received')
		expect(w.text()).toContain('4 of 5 tenderers, signed')
	})

	it('shows a zero', async () => {
		fetchListTotal.mockResolvedValue(0)
		const w = mountFacts([RECEIVED])
		await flush()
		expect(w.text()).toContain('0 of 0 tenderers, signed')
	})

	it('leaves the row out while one of its counts cannot be read', async () => {
		fetchListTotal.mockImplementation((register, schema, filter) => (filter.selfDeclaration ? Promise.reject(new Error('down')) : Promise.resolve(5)))
		const w = mountFacts([{ path: 'title', label: 'Tender' }, RECEIVED])
		await flush()
		expect(w.text()).toContain('Groenonderhoud')
		expect(w.text()).not.toContain('Received')
		expect(w.text()).not.toContain('tenderers')
	})

	it('counts a part of a figure tile\'s note, so the note reads under the value', async () => {
		const ENDING = { register: 'dossiq', schema: 'supplierContract', filter: { endDate: { lt: '@today+90d' } } }
		const RUNNING = { register: 'dossiq', schema: 'supplierContract', filter: { status: ['active'] } }
		fetchListTotal.mockImplementation((register, schema, filter) => Promise.resolve(filter.endDate ? 4 : 23))
		const w = mount(CnFactsWidget, {
			propsData: {
				objectData: CASE,
				objectId: 'case-1',
				content: {
					layout: 'tiles',
					tileStyle: 'figures',
					fields: [{ label: 'Ending within 90 days', countFrom: ENDING, note: { separator: ' ', parts: [{ text: 'Of the' }, { countFrom: RUNNING, phrase: '{n} running contracts' }] } }],
				},
			},
			provide: { cnTranslate: (s) => s },
			stubs: { NcLoadingIcon: true },
		})
		await flush()
		expect(fetchListTotal).toHaveBeenCalledTimes(2)
		expect(w.text()).toContain('4')
		expect(w.text()).toContain('Of the 23 running contracts')
	})
})
