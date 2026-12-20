/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A chart resolves its reference group keys with one `_ids` read, and reads
 * one object on its own only when the list answer lacks it.
 */
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: jest.fn((p, params) => {
		let out = p
		for (const [k, v] of Object.entries(params || {})) {
			out = out.replace(`{${k}}`, v)
		}
		return `/nc${out}`
	}),
}))
jest.mock('../../src/store/useObjectStore.js', () => ({
	__esModule: true,
	useObjectStore: () => {
		throw new Error('no active pinia')
	},
}))

const axios = require('@nextcloud/axios').default
const CnChartWidget = require('../../src/components/CnChartWidget/CnChartWidget.vue').default
const { readKeyVocabulary, readRowsByIds, vocabularyCovers } = require('../../src/utils/readRowsByIds.js')

const { resolveGroupByLabels, displayString } = CnChartWidget.methods
const ctx = { displayString }

const rows = [
	{ id: 'a', title: 'Alpha', colour: 'red' },
	{ '@self': { id: 'b', name: 'Bee' }, colour: 'blue' },
]

/**
 * The axios mock: a list read answers `rows`, a single read answers its own object.
 *
 * @param {string} url The URL.
 * @param {object} [config] The axios config.
 * @return {Promise<object>} The response.
 */
function answer(url, config) {
	if (config && config.params && config.params._ids) {
		return Promise.resolve({ data: { results: rows } })
	}
	const id = url.split('/').pop()
	return Promise.resolve({ data: { id, title: `Single ${id}` } })
}

describe('CnChartWidget reference labels in one read', () => {
	beforeEach(() => {
		axios.get.mockReset()
		axios.get.mockImplementation(answer)
	})

	it('groupBy.reference: one _ids read, and a single read for the key the list lacks', async () => {
		const labels = await resolveGroupByLabels.call(ctx, 'dossiq', { schema: 'caseType', labelField: 'title' }, [{ key: 'a' }, { key: 'b' }, { key: 'c' }, { key: null }])
		expect(labels).toEqual(['Alpha', 'Bee', 'Single c', '—'])
		const listCalls = axios.get.mock.calls.filter(([, config]) => config && config.params && config.params._ids)
		expect(listCalls).toHaveLength(1)
		expect(listCalls[0][0]).toBe('/nc/apps/openregister/api/objects/dossiq/caseType')
		expect(listCalls[0][1].params).toEqual({ _ids: 'a,b,c', _limit: 3 })
		expect(axios.get).toHaveBeenCalledTimes(2)
	})

	it('groupBy.reference with a keyField: one read filtered on that field, no single read for a key it lacks', async () => {
		// @spec openspec/specs/chart-widget/spec.md#requirement-a-charts-reference-group-labels-come-from-one-read
		axios.get.mockImplementation((url, config) => (config && config.params && config.params.key
			? Promise.resolve({ data: { results: [{ id: 'u1', key: 'vergunningen', name: 'Permits' }, { id: 'u2', key: 'sales', name: 'Sales' }] } })
			: answer(url, config)))
		const labels = await resolveGroupByLabels.call(ctx, 'pipelinq', { schema: 'ticketCategory', keyField: 'key', labelField: 'name' }, [{ key: 'vergunningen' }, { key: 'sales' }, { key: 'bezwaar' }])
		expect(labels).toEqual(['Permits', 'Sales', 'bezwaar'])
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(axios.get.mock.calls[0][0]).toBe('/nc/apps/openregister/api/objects/pipelinq/ticketCategory')
		expect(axios.get.mock.calls[0][1].params).toEqual({ key: ['vergunningen', 'sales', 'bezwaar'], _limit: 20 })
	})

	it('groupBy.reference with a keyField reads one key at a time when the filtered read fails', async () => {
		// @spec openspec/specs/chart-widget/spec.md#requirement-a-charts-reference-group-labels-come-from-one-read
		axios.get.mockImplementation((url, config) => (config && config.params && config.params.key ? Promise.reject(new Error('down')) : answer(url, config)))
		const labels = await resolveGroupByLabels.call(ctx, 'pipelinq', { schema: 'ticketCategory', keyField: 'key', labelField: 'title' }, [{ key: 'a' }, { key: 'b' }])
		expect(labels).toEqual(['Single a', 'Single b'])
		expect(axios.get).toHaveBeenCalledTimes(3)
	})

	it('falls back to single reads when the list read fails', async () => {
		axios.get.mockImplementation((url, config) => (config && config.params && config.params._ids ? Promise.reject(new Error('down')) : answer(url, config)))
		const labels = await resolveGroupByLabels.call(ctx, 'dossiq', { schema: 'caseType', labelField: 'title' }, [{ key: 'a' }, { key: 'b' }])
		expect(labels).toEqual(['Single a', 'Single b'])
	})
})

describe('readRowsByIds', () => {
	beforeEach(() => {
		axios.get.mockReset()
		axios.get.mockImplementation(answer)
	})

	it('reads nothing for fewer than two ids or without register/schema', async () => {
		expect((await readRowsByIds('r', 's', ['a'])).size).toBe(0)
		expect((await readRowsByIds('', 's', ['a', 'b'])).size).toBe(0)
		expect(axios.get).not.toHaveBeenCalled()
	})

	it('maps rows by id, @self.id or uuid, and drops rows nobody asked for', async () => {
		axios.get.mockResolvedValue({ data: [...rows, { uuid: 'u1' }, { id: 'zz' }] })
		const out = await readRowsByIds('r', 's', ['a', 'b', 'u1', 'a', ''])
		expect([...out.keys()].sort()).toEqual(['a', 'b', 'u1'])
		expect(axios.get.mock.calls[0][1].params._ids).toBe('a,b,u1')
	})

	it('asks in chunks of a hundred ids', async () => {
		axios.get.mockResolvedValue({ data: { results: [] } })
		await readRowsByIds('r', 's', Array.from({ length: 250 }, (_, i) => `id${i}`))
		expect(axios.get).toHaveBeenCalledTimes(3)
		expect(axios.get.mock.calls[2][1].params._limit).toBe(50)
	})
})

describe('keyed reference labels read beside the aggregation', () => {
	// @spec openspec/specs/chart-widget/spec.md#requirement-a-charts-keyed-reference-labels-are-read-beside-its-aggregation
	const categories = { results: [{ id: 'u1', key: 'vergunningen', name: 'Permits' }, { id: 'u2', key: 'sales', name: 'Sales' }], total: 2 }

	beforeEach(() => {
		axios.get.mockReset()
	})

	it('reads the first hundred rows by key and says whether that is the whole collection', async () => {
		axios.get.mockResolvedValueOnce({ data: categories })
		const vocabulary = await readKeyVocabulary('pipelinq', 'ticketCategory', 'key')
		expect(axios.get.mock.calls[0][0]).toBe('/nc/apps/openregister/api/objects/pipelinq/ticketCategory')
		expect(axios.get.mock.calls[0][1].params).toEqual({ _limit: 100 })
		expect([...vocabulary.keys()]).toEqual(['vergunningen', 'sales'])
		expect(vocabulary.answered).toBe(true)
		expect(vocabulary.complete).toBe(true)
		axios.get.mockResolvedValueOnce({ data: { results: categories.results, total: 500 } })
		expect((await readKeyVocabulary('pipelinq', 'ticketCategory', 'key')).complete).toBe(false)
		expect((await readKeyVocabulary('pipelinq', 'ticketCategory', 'id')).answered).toBe(false)
		axios.get.mockRejectedValueOnce(new Error('down'))
		expect((await readKeyVocabulary('pipelinq', 'ticketCategory', 'key')).answered).toBe(false)
	})

	it('covers keys it holds, or any key when it is the whole collection', () => {
		const partial = new Map([['a', {}]])
		partial.answered = true
		partial.complete = false
		expect(vocabularyCovers(partial, ['a', null, ''])).toBe(true)
		expect(vocabularyCovers(partial, ['a', 'b'])).toBe(false)
		partial.complete = true
		expect(vocabularyCovers(partial, ['a', 'b'])).toBe(true)
		expect(vocabularyCovers(null, ['a'])).toBe(false)
	})

	it('takes the labels from a vocabulary that covers the groups, with no read by key', async () => {
		axios.get.mockResolvedValueOnce({ data: categories })
		const vocabularyRead = readKeyVocabulary('pipelinq', 'ticketCategory', 'key')
		const labels = await resolveGroupByLabels.call(ctx, 'pipelinq', { schema: 'ticketCategory', keyField: 'key', labelField: 'name' }, [{ key: 'vergunningen' }, { key: 'sales' }, { key: 'bezwaar' }], vocabularyRead)
		expect(labels).toEqual(['Permits', 'Sales', 'bezwaar'])
		expect(axios.get).toHaveBeenCalledTimes(1)
	})

	it('reads by key when a partial vocabulary lacks a group', async () => {
		axios.get.mockImplementation((url, config) => (config && config.params && config.params.key
			? Promise.resolve({ data: { results: [{ key: 'bezwaar', name: 'Objections' }] } })
			: Promise.resolve({ data: { results: categories.results, total: 300 } })))
		const vocabularyRead = readKeyVocabulary('pipelinq', 'ticketCategory', 'key')
		const labels = await resolveGroupByLabels.call(ctx, 'pipelinq', { schema: 'ticketCategory', keyField: 'key', labelField: 'name' }, [{ key: 'sales' }, { key: 'bezwaar' }], vocabularyRead)
		expect(labels).toEqual(['sales', 'Objections'])
		expect(axios.get).toHaveBeenCalledTimes(2)
	})
})
