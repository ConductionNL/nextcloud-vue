/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A part of a facts row can read a field of the first record of a related
 * list: board DqContracts' Prestaties card reads "SLA nagekomen 98% ·
 * 1 overschrijding in contract C-2025-014", the contract of the supplier's
 * latest breached delivery.
 *
 * @spec openspec/changes/facts-part-first-record/specs/facts-widget/spec.md#requirement-a-facts-part-can-read-the-first-record-of-a-related-list
 */
const mockResolve = jest.fn()

jest.mock('../../src/composables/useRefLabels.js', () => ({
	__esModule: true,
	useRefLabels: () => ({ resolve: (...args) => mockResolve(...args) }),
}))

jest.mock('../../src/utils/fetchFilterCounts.js', () => ({
	__esModule: true,
	...jest.requireActual('../../src/utils/fetchFilterCounts.js'),
	fetchListTotal: jest.fn(),
	fetchFirstRecord: jest.fn(),
}))

const { mount } = require('@vue/test-utils')
const { fetchFirstRecord, fetchListTotal } = require('../../src/utils/fetchFilterCounts.js')
const CnFactsWidget = require('../../src/components/CnFactsWidget/CnFactsWidget.vue').default

const SUPPLIER = { id: 'sup-1', legalName: 'Groen & Co' }
const BREACHED = { register: 'dossiq', schema: 'supplierDelivery', filter: { supplier: '@objectId', slaBreached: true } }
const LATEST_BREACH = { ...BREACHED, sort: { field: 'deliveredAt', dir: 'desc' } }
const SLA = {
	label: 'SLA met',
	parts: [
		{ countFrom: BREACHED, phrase: '{n} breaches', phraseOne: '1 breach', phraseZero: 'no breaches' },
		{ firstFrom: LATEST_BREACH, path: 'contract', label: 'in contract', resolve: { register: 'dossiq', schema: 'supplierContract', labelField: 'reference' } },
	],
	separator: ' ',
}

async function flush() {
	for (let i = 0; i < 8; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
	}
}

function mountFacts(fields) {
	return mount(CnFactsWidget, {
		propsData: { objectData: SUPPLIER, objectId: 'sup-1', content: { fields } },
		provide: { cnTranslate: (s) => s },
		stubs: { NcLoadingIcon: true },
	})
}

describe('CnFactsWidget part firstFrom', () => {
	beforeEach(() => {
		fetchListTotal.mockReset()
		fetchFirstRecord.mockReset()
		mockResolve.mockReset()
	})

	it('names the contract of the latest breach after the count', async () => {
		fetchListTotal.mockResolvedValue(1)
		fetchFirstRecord.mockResolvedValue({ id: 'del-9', contract: 'con-14' })
		mockResolve.mockResolvedValue({ 'con-14': 'C-2025-014' })
		const w = mountFacts([SLA])
		await flush()
		expect(fetchFirstRecord).toHaveBeenCalledTimes(1)
		expect(fetchFirstRecord).toHaveBeenCalledWith('dossiq', 'supplierDelivery', BREACHED.filter, LATEST_BREACH.sort, expect.objectContaining({ objectId: 'sup-1' }))
		expect(mockResolve).toHaveBeenCalledWith('dossiq', 'supplierContract', ['con-14'], 'reference')
		expect(w.text()).toContain('1 breach in contract C-2025-014')
	})

	it('reads a plain field of the first record without resolve', async () => {
		fetchListTotal.mockResolvedValue(2)
		fetchFirstRecord.mockResolvedValue({ id: 'del-9', reference: 'LV-2026-050' })
		const w = mountFacts([{ label: 'Latest', parts: [{ firstFrom: LATEST_BREACH, path: 'reference' }] }])
		await flush()
		expect(w.text()).toContain('LV-2026-050')
	})

	it('leaves the part out when the list is empty or cannot be read', async () => {
		fetchListTotal.mockResolvedValue(0)
		fetchFirstRecord.mockResolvedValue(null)
		const w = mountFacts([SLA])
		await flush()
		expect(w.text()).toContain('no breaches')
		expect(w.text()).not.toContain('in contract')

		fetchFirstRecord.mockRejectedValue(new Error('down'))
		const down = mountFacts([SLA])
		await flush()
		expect(down.text()).toContain('no breaches')
		expect(down.text()).not.toContain('in contract')
	})
})
