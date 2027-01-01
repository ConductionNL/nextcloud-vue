/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The endpoint index source reads a grouped answer as one row per child
 * (`rowsFlatten`), such as larpinq's staff: each role holds its members.
 *
 * @spec openspec/changes/archive/2026-12-05-index-endpoint-source/specs/index-page/spec.md#requirement-an-index-page-can-list-rows-from-an-app-endpoint
 */
const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}` }))

import { resolveIndexSource } from '../../src/composables/indexSources.js'

const answer = {
	roles: [
		{ role: 'game-master', members: [{ uid: 'ann', displayName: 'Ann' }, { uid: 'bo', displayName: 'Bo' }] },
		{ role: 'organiser', members: [] },
		{ role: 'storyteller', members: [{ uid: 'cy', displayName: 'Cy', role: 'own' }] },
	],
	invites: [],
}

beforeEach(() => mockGet.mockReset())

describe('endpoint source rowsFlatten', () => {
	it('makes one row per member and keeps the role on it', async () => {
		mockGet.mockResolvedValue({ data: answer })
		const source = resolveIndexSource('endpoint')
		await source.load({ url: '/apps/larpinq/api/staff', rowsPath: 'roles', rowsFlatten: 'members' })
		expect(source.rows()).toEqual([
			{ role: 'game-master', uid: 'ann', displayName: 'Ann' },
			{ role: 'game-master', uid: 'bo', displayName: 'Bo' },
			{ role: 'storyteller', uid: 'cy', displayName: 'Cy' },
		].map((row) => (row.uid === 'cy' ? { ...row, role: 'own' } : row)))
		expect(source.total()).toBe(3)
	})

	it('does not send rowsFlatten as a query parameter', async () => {
		mockGet.mockResolvedValue({ data: answer })
		const source = resolveIndexSource('endpoint')
		await source.load({ url: '/apps/larpinq/api/staff', rowsPath: 'roles', rowsFlatten: 'members' })
		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/larpinq/api/staff', { params: {} })
	})

	it('counts the flattened rows', async () => {
		mockGet.mockResolvedValue({ data: answer })
		const source = resolveIndexSource('endpoint')
		expect(await source.count({ url: '/apps/larpinq/api/staff', rowsPath: 'roles', rowsFlatten: 'members' })).toBe(3)
	})

	it('leaves the rows as read when rowsFlatten is not set', async () => {
		mockGet.mockResolvedValue({ data: answer })
		const source = resolveIndexSource('endpoint')
		await source.load({ url: '/apps/larpinq/api/staff', rowsPath: 'roles' })
		expect(source.rows()).toHaveLength(3)
		expect(source.rows()[0].role).toBe('game-master')
	})
})
