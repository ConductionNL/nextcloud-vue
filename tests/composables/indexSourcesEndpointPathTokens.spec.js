/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The endpoint index source fills the path tokens of its url
 * (`/api/objects/duplicates/{register}/{schema}`) from the page's register and
 * schema selection, instead of sending them literally.
 *
 * @spec openspec/changes/index-endpoint-path-tokens/specs/index-page/spec.md#requirement-an-endpoint-source-fills-the-path-tokens-of-its-url
 */
const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}` }))

import { flushPromises, mount } from '@vue/test-utils'
import { reactive, ref } from 'vue'
import { pagePathValues, useNamedSource } from '../../src/components/CnIndexPage/useNamedSource.js'
import { resolveIndexSource } from '../../src/composables/indexSources.js'

const URL = '/apps/openregister/api/objects/duplicates/{register}/{schema}'

beforeEach(() => mockGet.mockReset())

describe('endpoint source path tokens', () => {
	it('fills each token from the config and leaves those keys out of the query', async () => {
		mockGet.mockResolvedValue({ data: { results: [{ id: 'p1' }] } })
		const source = resolveIndexSource('endpoint')
		await source.load({ url: URL, register: 'woo', schema: 'besluit', limit: 20 })
		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/openregister/api/objects/duplicates/woo/besluit', { params: { limit: 20 } })
		expect(source.rows()).toEqual([{ id: 'p1' }])
	})

	it('encodes a token value', async () => {
		mockGet.mockResolvedValue({ data: [] })
		const source = resolveIndexSource('endpoint')
		await source.load({ url: URL, register: 'a/b', schema: 'c d' })
		expect(mockGet.mock.calls[0][0]).toBe('/index.php/apps/openregister/api/objects/duplicates/a%2Fb/c%20d')
	})

	it('requests nothing while a token has no value, and says nothing is wrong', async () => {
		const error = jest.spyOn(console, 'error').mockImplementation(() => {})
		const source = resolveIndexSource('endpoint')
		await source.load({ url: URL, register: 'woo' })
		expect(mockGet).not.toHaveBeenCalled()
		expect(source.rows()).toEqual([])
		expect(source.refusal()).toBe('')
		expect(error).not.toHaveBeenCalled()
		expect(Number.isNaN(await source.count({ url: URL, schema: 'besluit' }))).toBe(true)
		error.mockRestore()
	})

	it('counts against the filled url', async () => {
		mockGet.mockResolvedValue({ data: { results: [], total: 7 } })
		const source = resolveIndexSource('endpoint')
		expect(await source.count({ url: URL, register: 'woo', schema: 'besluit', status: 'open' })).toBe(7)
		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/openregister/api/objects/duplicates/woo/besluit', { params: { status: 'open' } })
	})

	it('keeps a url without tokens as it was', async () => {
		mockGet.mockResolvedValue({ data: [] })
		const source = resolveIndexSource('endpoint')
		await source.load({ url: '/apps/dossiq/api/postvak', register: 'woo' })
		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/dossiq/api/postvak', { params: { register: 'woo' } })
	})
})

describe('pagePathValues', () => {
	it('gives the page register and schema only for the tokens the endpoint url names', () => {
		expect(pagePathValues({ entitySource: 'endpoint', sourceConfig: { url: URL }, register: 'woo', schema: 'besluit' })).toEqual({ register: 'woo', schema: 'besluit' })
		expect(pagePathValues({ entitySource: 'endpoint', sourceConfig: { url: '/apps/x/{register}' }, register: 'woo', schema: 'besluit' })).toEqual({ register: 'woo' })
		expect(pagePathValues({ entitySource: 'endpoint', sourceConfig: { url: URL }, register: 5, schema: { slug: 'besluit' } })).toEqual({ register: '5', schema: 'besluit' })
	})

	it('gives nothing for another source, a url without tokens or an empty selection', () => {
		expect(pagePathValues({ entitySource: 'tasks', sourceConfig: { url: URL }, register: 'woo', schema: 'besluit' })).toEqual({})
		expect(pagePathValues({ entitySource: 'endpoint', sourceConfig: { url: '/apps/dossiq/api/postvak' }, register: 'woo', schema: 'besluit' })).toEqual({})
		expect(pagePathValues({ entitySource: 'endpoint', sourceConfig: { url: URL }, register: '', schema: null })).toEqual({})
		expect(pagePathValues({ entitySource: 'endpoint', register: 'woo' })).toEqual({})
	})
})

describe('a page over an endpoint url with path tokens', () => {
	it('requests the url filled from the page and reloads when the register changes', async () => {
		mockGet.mockResolvedValue({ data: { results: [] } })
		const props = reactive({ entitySource: 'endpoint', objects: [], quickFilters: null, register: 'woo', schema: 'besluit', sourceConfig: { url: URL } })
		mount({
			template: '<div />',
			setup() {
				return { named: useNamedSource(props, { activeQuickFilterIndex: ref(null), searchTerm: ref('') }) }
			},
		})
		await flushPromises()
		expect(mockGet.mock.calls[0][0]).toBe('/index.php/apps/openregister/api/objects/duplicates/woo/besluit')
		expect(mockGet.mock.calls[0][1].params).toEqual({})

		props.register = 'other'
		await flushPromises()
		expect(mockGet).toHaveBeenCalledTimes(2)
		expect(mockGet.mock.calls[1][0]).toBe('/index.php/apps/openregister/api/objects/duplicates/other/besluit')
	})
})
