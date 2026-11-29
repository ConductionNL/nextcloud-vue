/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * When the rows arrive the table's group and user name lookups go out before
 * the rows render, so they run beside that render instead of after it.
 */
jest.mock('../../src/utils/primeCellNames.js', () => ({
	__esModule: true,
	primeCellNameLookups: jest.fn(),
}))

const { primeCellNameLookups } = require('../../src/utils/primeCellNames.js')
const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

const handler = CnIndexPage.watch.effectiveObjects.handler

describe('CnIndexPage primes the cell name lookups', () => {
	beforeEach(() => primeCellNameLookups.mockClear())

	it('hands the rows and the rendered columns over in table view', () => {
		const rows = [{ id: 1, assignedGroup: 'team-a' }]
		const columns = [{ key: 'assignedGroup', widget: 'group' }]
		handler.call({ currentViewMode: 'table', renderedColumns: columns, collectionUrl: '', isSelfFetchMode: false }, rows)
		expect(primeCellNameLookups).toHaveBeenCalledWith(rows, columns)
	})

	it('leaves other views to their own cells', () => {
		handler.call({ currentViewMode: 'cards', renderedColumns: [], collectionUrl: '', isSelfFetchMode: false }, [{ id: 1 }])
		expect(primeCellNameLookups).not.toHaveBeenCalled()
	})
})
