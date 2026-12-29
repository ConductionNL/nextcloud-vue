/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * OpenRegister's foundation entities (schemas, registers, sources) are named
 * record and list sources, so a `type: "detail"` page reads one with
 * `entitySource: "schemas"` and no url in the manifest.
 *
 * @spec openspec/changes/foundation-entity-record-sources/specs/foundation-entity-sources/spec.md
 */
const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}` }))

import { indexSources, resolveIndexSource, resolveRecordSource } from '../../src/composables/indexSources.js'

beforeEach(() => mockGet.mockReset())

describe.each(['schemas', 'registers', 'sources'])('the %s source', (name) => {
	it('is registered and reads one record', () => {
		expect(typeof indexSources[name]).toBe('function')
		expect(resolveRecordSource(name)).not.toBeNull()
	})

	it('reads the record once at the OpenRegister url, without the page restating it', async () => {
		mockGet.mockResolvedValue({ data: { id: 7, title: 'Meldingen' } })
		const source = resolveRecordSource(name)
		// CnDetailPage hands over its sourceConfig, which a manifest leaves out.
		source.configure(undefined)
		await source.loadRecord('7')
		expect(mockGet).toHaveBeenCalledTimes(1)
		expect(mockGet).toHaveBeenCalledWith(`/index.php/apps/openregister/api/${name}/7`)
		expect(source.record('7')).toEqual({ id: 7, title: 'Meldingen' })
		expect(source.recordError('7')).toBeNull()
	})

	it('keeps the fixed url when a sourceConfig names another one', async () => {
		mockGet.mockResolvedValue({ data: { id: 3 } })
		const source = resolveRecordSource(name)
		source.configure({ url: '/apps/x/api/y/{id}' })
		await source.loadRecord('3')
		expect(mockGet).toHaveBeenCalledWith(`/index.php/apps/openregister/api/${name}/3`)
	})

	it.each([403, 404])('reports a %s read by its status and shows no record', async (status) => {
		mockGet.mockRejectedValue({ response: { status } })
		const source = resolveRecordSource(name)
		source.configure(undefined)
		await source.loadRecord('9')
		expect(mockGet).toHaveBeenCalledTimes(1)
		expect(source.record('9')).toBeNull()
		expect(source.recordError('9')).toBe(status)
	})

	it('lists the collection from its results, with default columns and no add button', async () => {
		mockGet.mockResolvedValue({ data: { results: [{ id: 1, title: 'A' }, { id: 2, title: 'B' }] } })
		const source = resolveIndexSource(name)
		await source.load({ entitySource: name, title: 'page keys never become parameters' })
		expect(mockGet).toHaveBeenCalledWith(`/index.php/apps/openregister/api/${name}`, { params: {} })
		expect(source.rows().map((row) => row.id)).toEqual([1, 2])
		expect(source.columns.map((column) => column.key)).toContain('title')
		expect(source.showAdd).toBe(false)
		expect(typeof source.title).toBe('string')
	})
})

describe('an unknown foundation source', () => {
	it('warns with the known sources and gives no record source', () => {
		const spy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		expect(resolveRecordSource('schemaz')).toBeNull()
		expect(spy).toHaveBeenCalled()
		expect(resolveIndexSource('schemaz')).toBeNull()
		expect(spy.mock.calls.flat().join(' ')).toContain('schemas, registers, sources')
		spy.mockRestore()
	})
})
