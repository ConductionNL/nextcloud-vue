/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 */

import CnIndexSidebar from '../../src/components/CnIndexSidebar/CnIndexSidebar.vue'

const mockGet = jest.fn()

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: (...args) => mockGet(...args) },
}))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => '/index.php' + path }))

/**
 * A stand-in for the component instance `loadReferenceOptions` runs on.
 *
 * @param {object} source The filter's optionsSource.
 * @return {object} The context.
 */
function context(source) {
	return {
		schemaFilters: [{ key: 'period', type: 'reference', optionsSource: source }],
		referenceOptions: {},
		referenceLoading: {},
		referenceOptionValue: (row, s) => row[s.valueField || 'id'],
		readPath: (row, path) => path.split('.').reduce((acc, key) => (acc === null || acc === undefined ? acc : acc[key]), row),
	}
}

describe('CnIndexSidebar reference filter over an endpoint', () => {
	beforeEach(() => mockGet.mockReset())

	it('reads the options from the url and the rowsPath', async () => {
		mockGet.mockResolvedValue({ data: { periods: [{ id: '2026-Q2', name: 'Q2' }, { id: '2026-Q1', name: 'Q1' }] } })
		const ctx = context({ url: '/apps/shillinq/api/periods', rowsPath: 'periods', labelField: 'name' })
		await CnIndexSidebar.methods.loadReferenceOptions.call(ctx)
		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/shillinq/api/periods', { params: {} })
		expect(ctx.referenceOptions.period).toEqual([{ id: '2026-Q1', label: 'Q1' }, { id: '2026-Q2', label: 'Q2' }])
	})

	it('leaves the picker empty when the endpoint fails', async () => {
		mockGet.mockRejectedValue(new Error('down'))
		jest.spyOn(console, 'error').mockImplementation(() => {})
		const ctx = context({ url: '/apps/shillinq/api/periods' })
		await CnIndexSidebar.methods.loadReferenceOptions.call(ctx)
		expect(ctx.referenceOptions.period).toEqual([])
	})
})
