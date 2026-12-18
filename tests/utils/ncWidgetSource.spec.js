// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

import axios from '@nextcloud/axios'
import fs from 'fs'
import path from 'path'
import { fetchNcDashboardWidgetList, resetNcDashboardWidgetList } from '../../src/utils/ncDashboardWidgetList.js'
import { loadNcWidgetItems, loadNcWidgetList, resetNcWidgetSource, setNcWidgetSource } from '../../src/utils/ncWidgetSource.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateOcsUrl: jest.fn((p) => `/ocs/v2.php${p}`),
}))

beforeEach(() => {
	axios.get.mockReset()
	resetNcWidgetSource()
	resetNcDashboardWidgetList()
})

describe('ncWidgetSource default (Dashboard app API)', () => {
	it('reads the list from the dashboard widgets endpoint', async () => {
		axios.get.mockResolvedValue({ data: { ocs: { data: { a: { id: 'a' } } } } })
		expect(await loadNcWidgetList()).toEqual({ a: { id: 'a' } })
		expect(axios.get.mock.calls[0][0]).toContain('/apps/dashboard/api/v1/widgets')
	})

	it('reads items from the versioned widget-items endpoint', async () => {
		axios.get.mockResolvedValue({ data: { ocs: { data: { a: { items: [1] } } } } })
		const data = await loadNcWidgetItems({ ids: ['a'], limit: 7, version: 2 })
		expect(data).toEqual({ a: { items: [1] } })
		expect(axios.get.mock.calls[0][0]).toContain('/apps/dashboard/api/v2/widget-items')
		expect(axios.get.mock.calls[0][1]).toEqual({ params: { widgets: ['a'], limit: 7 } })
	})

	it('keeps the single-id query parameter of the tile', async () => {
		axios.get.mockResolvedValue({ data: { ocs: { data: {} } } })
		await loadNcWidgetItems({ ids: ['a'], limit: 30, version: 2, idsParam: 'widgets[]' })
		expect(axios.get.mock.calls[0][1]).toEqual({ params: { 'widgets[]': 'a', limit: 30 } })
	})
})

describe('ncWidgetSource configured', () => {
	it('uses the configured list for every consumer and never calls the dashboard', async () => {
		setNcWidgetSource({ list: async () => [{ id: 'a', title: 'A' }, { id: 'b' }] })
		expect(await fetchNcDashboardWidgetList()).toEqual({ a: { id: 'a', title: 'A' }, b: { id: 'b' } })
		expect(axios.get).not.toHaveBeenCalled()
	})

	it('accepts a plain list answer, an OCS envelope and a widgets array', async () => {
		setNcWidgetSource({ list: async () => ({ a: { id: 'a' } }) })
		expect(await loadNcWidgetList()).toEqual({ a: { id: 'a' } })
		setNcWidgetSource({ list: async () => ({ ocs: { data: { a: { id: 'a' } } } }) })
		expect(await loadNcWidgetList()).toEqual({ a: { id: 'a' } })
		setNcWidgetSource({ list: async () => ({ widgets: [{ id: 'a' }] }) })
		expect(await loadNcWidgetList()).toEqual({ a: { id: 'a' } })
	})

	it('hands ids, limit and version to the configured items source', async () => {
		const items = jest.fn(async () => ({ a: { items: [1, 2] } }))
		setNcWidgetSource({ items })
		expect(await loadNcWidgetItems({ ids: ['a'], limit: 5, version: 2 })).toEqual({ a: { items: [1, 2] } })
		expect(items).toHaveBeenCalledWith({ ids: ['a'], limit: 5, version: 2 })
		expect(axios.get).not.toHaveBeenCalled()
	})

	it('unwraps an OCS envelope from the items source', async () => {
		setNcWidgetSource({ items: async () => ({ ocs: { data: { a: { items: [1] } } } }) })
		expect(await loadNcWidgetItems({ ids: ['a'] })).toEqual({ a: { items: [1] } })
	})

	it('keeps the dashboard API for the member that was left out', async () => {
		setNcWidgetSource({ list: async () => ({}) })
		axios.get.mockResolvedValue({ data: { ocs: { data: {} } } })
		await loadNcWidgetItems({ ids: ['a'] })
		expect(axios.get).toHaveBeenCalledTimes(1)
	})
})

describe('single source guard', () => {
	/**
	 * @param {string} dir The directory to walk.
	 * @return {string[]} The source files below it.
	 */
	function walk(dir) {
		return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
			const full = path.join(dir, entry.name)
			if (entry.isDirectory()) {
				return walk(full)
			}
			return /\.(js|vue)$/.test(entry.name) ? [full] : []
		})
	}

	it('builds an apps/dashboard/api URL in no file but ncWidgetSource.js', () => {
		const offenders = walk(path.join(__dirname, '../../src'))
			.filter((file) => !file.endsWith(path.join('utils', 'ncWidgetSource.js')))
			.filter((file) => /generateOcsUrl\([^)]*dashboard\/api/.test(fs.readFileSync(file, 'utf8')))
		expect(offenders).toEqual([])
	})
})
