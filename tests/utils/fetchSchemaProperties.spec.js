/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: (path, params = {}) => path.replace(/\{(\w+)\}/g, (_, k) => params[k]),
}))
jest.mock('@nextcloud/l10n', () => ({ __esModule: true, getLanguage: () => 'nl' }))

const axios = require('@nextcloud/axios').default
const { fetchSchemaProperties, fetchSchemaPropertyDetails, clearSchemaPropertiesCache } = require('../../src/utils/fetchSchemaProperties.js')

const SCHEMA = {
	properties: {
		id: { type: 'string' },
		title: { type: 'string', title: 'Title', titles: { nl: 'Titel' } },
		closedOn: { type: 'string', format: 'date', title: 'Closed on' },
		amount: { type: 'number' },
	},
}

describe('fetchSchemaProperties (#3250)', () => {
	beforeEach(() => {
		clearSchemaPropertiesCache()
		axios.get.mockReset()
	})

	it('reads the schema definition, so a property the first object leaves empty is offered', async () => {
		axios.get.mockResolvedValueOnce({ data: SCHEMA })
		const fields = await fetchSchemaProperties('cases', 'case')
		expect(fields).toEqual(['title', 'closedOn', 'amount'])
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(axios.get).toHaveBeenCalledWith('/apps/openregister/api/schemas/case', { params: { register: 'cases' } })
	})

	it('keeps id when asked', async () => {
		axios.get.mockResolvedValueOnce({ data: SCHEMA })
		expect(await fetchSchemaProperties('cases', 'case', { includeId: true })).toEqual(['id', 'title', 'closedOn', 'amount'])
	})

	it('gives title, type and format per property, the title in the reader\'s language', async () => {
		axios.get.mockResolvedValueOnce({ data: SCHEMA })
		const details = await fetchSchemaPropertyDetails('cases', 'case')
		expect(details).toEqual([
			{ key: 'title', title: 'Titel', type: 'string', format: null },
			{ key: 'closedOn', title: 'Closed on', type: 'string', format: 'date' },
			{ key: 'amount', title: 'amount', type: 'number', format: null },
		])
	})

	it('reads a register/schema once for every caller', async () => {
		axios.get.mockResolvedValue({ data: SCHEMA })
		await Promise.all([fetchSchemaProperties('cases', 'case'), fetchSchemaProperties('cases', 'case', { includeId: true })])
		await fetchSchemaPropertyDetails('cases', 'case')
		expect(axios.get).toHaveBeenCalledTimes(1)
	})

	it('samples one object when the schema cannot be read', async () => {
		axios.get
			.mockRejectedValueOnce(new Error('403'))
			.mockResolvedValueOnce({ data: { results: [{ '@self': {}, id: '1', name: 'A', status: 'open' }] } })
		expect(await fetchSchemaProperties('cases', 'case')).toEqual(['name', 'status'])
		expect(axios.get).toHaveBeenLastCalledWith('/apps/openregister/api/objects/cases/case', { params: { _limit: 1 } })
	})

	it('does not keep an empty answer, so the next form asks again', async () => {
		axios.get.mockRejectedValue(new Error('down'))
		expect(await fetchSchemaProperties('cases', 'case')).toEqual([])
		axios.get.mockReset()
		axios.get.mockResolvedValueOnce({ data: SCHEMA })
		expect(await fetchSchemaProperties('cases', 'case')).toEqual(['title', 'closedOn', 'amount'])
	})

	it('answers nothing without register or schema', async () => {
		expect(await fetchSchemaProperties('', 'case')).toEqual([])
		expect(await fetchSchemaPropertyDetails('cases', '')).toEqual([])
		expect(axios.get).not.toHaveBeenCalled()
	})
})
