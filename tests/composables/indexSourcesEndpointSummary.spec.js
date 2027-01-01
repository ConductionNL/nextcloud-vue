/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An endpoint index reads a declared summary (a verdict, counts, a flag) off
 * the same answer as its rows, through `summary()`, so the page shows it above
 * the list without a second request.
 *
 * @spec openspec/changes/archive/2027-01-01-endpoint-index-summary-and-switch/specs/index-page/spec.md#requirement-an-endpoint-index-shows-a-summary-of-its-answer
 */
const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}` }))

import { resolveIndexSource } from '../../src/composables/indexSources.js'

const answer = {
	results: [{ id: 'a' }, { id: 'b' }],
	verdict: 'Two destinations are outside the EU',
	counts: { eu: 1, outside: 2 },
	euOnly: false,
}

const summary = [
	{ label: 'Verdict', path: 'verdict' },
	{ label: 'In the EU', path: 'counts.eu' },
	{ label: 'Outside the EU', path: 'counts.outside' },
	{ label: 'EU only', path: 'euOnly' },
	{ label: 'Missing', path: 'nowhere' },
	{ label: 'A whole object', path: 'counts' },
]

beforeEach(() => mockGet.mockReset())

describe('endpoint source summary', () => {
	it('is empty before anything is loaded', () => {
		expect(resolveIndexSource('endpoint').summary()).toEqual([])
	})

	it('reads each declared entry off the answer in order, with one request', async () => {
		mockGet.mockResolvedValue({ data: answer })
		const source = resolveIndexSource('endpoint')
		await source.load({ url: '/apps/integriq/api/egress/destinations', summary })

		expect(mockGet).toHaveBeenCalledTimes(1)
		expect(source.rows()).toHaveLength(2)
		expect(source.summary()).toEqual([
			{ label: 'Verdict', value: 'Two destinations are outside the EU' },
			{ label: 'In the EU', value: '1' },
			{ label: 'Outside the EU', value: '2' },
			{ label: 'EU only', value: 'No' },
		])
	})

	it('never sends the declaration as a query parameter', async () => {
		mockGet.mockResolvedValue({ data: answer })
		await resolveIndexSource('endpoint').load({ url: '/apps/x/api/y', summary })
		expect(mockGet.mock.calls[0][1].params).toEqual({})
	})

	it('is empty without a declaration and after a refusal', async () => {
		const source = resolveIndexSource('endpoint')
		mockGet.mockResolvedValueOnce({ data: answer })
		await source.load({ url: '/apps/x/api/y' })
		expect(source.summary()).toEqual([])

		mockGet.mockResolvedValueOnce({ data: answer })
		await source.load({ url: '/apps/x/api/y', summary })
		expect(source.summary()).toHaveLength(4)
		mockGet.mockRejectedValueOnce({ response: { status: 403, data: {} } })
		await source.load({ url: '/apps/x/api/y', summary })
		expect(source.summary()).toEqual([])
	})
})
