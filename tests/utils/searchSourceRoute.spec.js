/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */
import { searchSourceRoute } from '../../src/utils/searchSourceRoute.js'

describe('searchSourceRoute', () => {
	it('opens a string route with the row id', () => {
		expect(searchSourceRoute('MeetingDetail', { id: 'm-1' })).toEqual({ name: 'MeetingDetail', params: { id: 'm-1' } })
	})

	it('reads the id from @self.id', () => {
		expect(searchSourceRoute('MeetingDetail', { '@self': { id: 'm-2' } })).toEqual({ name: 'MeetingDetail', params: { id: 'm-2' } })
	})

	it('gives no route without an id or a name', () => {
		expect(searchSourceRoute('MeetingDetail', {})).toBeNull()
		expect(searchSourceRoute('', { id: 'x' })).toBeNull()
		expect(searchSourceRoute(null, { id: 'x' })).toBeNull()
		expect(searchSourceRoute({ params: { id: '{id}' } }, { id: 'x' })).toBeNull()
	})

	it('picks the name through nameMap, with * for other values', () => {
		const route = { nameField: 'kind', nameMap: { a: 'A', '*': 'Other' } }
		expect(searchSourceRoute(route, { id: '1', kind: 'a' }).name).toBe('A')
		expect(searchSourceRoute(route, { id: '1', kind: 'b' }).name).toBe('Other')
		expect(searchSourceRoute({ nameField: 'kind', nameMap: { a: 'A' } }, { id: '1', kind: 'b' })).toBeNull()
	})

	it('fills params by dot-path and gives no route when one has no value', () => {
		const route = { name: 'Detail', params: { slug: '{catalog.slug}', id: '{id}' } }
		expect(searchSourceRoute(route, { id: '1', catalog: { slug: 'woo' } })).toEqual({ name: 'Detail', params: { slug: 'woo', id: '1' } })
		expect(searchSourceRoute(route, { id: '1' })).toBeNull()
	})

	it('drops a query value without a value and keeps the rest', () => {
		const route = { name: 'Detail', query: { catalog: '{catalog}', tab: 'files' } }
		expect(searchSourceRoute(route, { id: '1' })).toEqual({ name: 'Detail', params: { id: '1' }, query: { tab: 'files' } })
	})
	it('takes the params and query of a nameMap entry that is a route object', () => {
		const route = {
			nameField: '@self.directory',
			nameMap: {
				local: { name: 'PublicationDetail', params: { catalogSlug: '{@self.catalogs.0.slug}', id: '{id}' }, query: {} },
				'*': 'FederatedPublication',
			},
			query: { catalog: '{@self.catalogs.0.slug}' },
		}
		const local = { id: 'p-1', '@self': { directory: 'local', catalogs: [{ slug: 'woo' }] } }
		expect(searchSourceRoute(route, local)).toEqual({ name: 'PublicationDetail', params: { catalogSlug: 'woo', id: 'p-1' } })
		expect(searchSourceRoute(route, { id: 'p-2', '@self': { directory: 'peer.nl' } })).toEqual({ name: 'FederatedPublication', params: { id: 'p-2' } })
		expect(searchSourceRoute(route, { id: 'p-3', '@self': { directory: 'local' } })).toBeNull()
	})
})
