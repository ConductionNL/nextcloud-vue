/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A reports page can read its cards from a list of objects (`cardSource`), as
 * OpenRegister's Reports page lists the report dashboards of its register.
 *
 * @spec openspec/changes/reports-page-card-source/specs/reports-page-card-source/spec.md
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (p) => p }))

import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnReportsPage from '../../src/components/CnReportsPage/CnReportsPage.vue'

const SOURCE = {
	url: '/apps/openregister/api/objects/reports/dashboard',
	responsePath: 'results',
	fields: { label: 'title', description: 'description', category: 'category', count: 'widgets' },
	route: 'ReportDetail',
	countLabel: '{count} widgets',
}

function mountPage(config) {
	return mount(CnReportsPage, {
		props: { page: { id: 'Reports', title: 'Reports', config } },
		global: { mocks: { $router: { push: () => Promise.resolve(), resolve: (loc) => ({ href: `/r/${loc.name}/${loc.params ? loc.params.id : ''}` }) } } },
	})
}

describe('CnReportsPage cardSource', () => {
	beforeEach(() => {
		axios.get.mockReset()
	})

	it('makes one card per object, with title, description, category and widget count', async () => {
		axios.get.mockResolvedValue({ data: { results: [
			{ id: 'd1', title: 'Audit', description: 'Who changed what', category: 'compliance', widgets: [{}, {}, {}] },
			{ id: 'd2', title: 'Usage', widgets: [] },
		] } })
		const w = mountPage({ cardSource: SOURCE })
		await flushPromises()

		expect(axios.get).toHaveBeenCalledWith('/apps/openregister/api/objects/reports/dashboard')
		const cards = w.vm.resolvedCards
		expect(cards.map((c) => c.label)).toEqual(['Audit', 'Usage'])
		expect(cards[0].description).toBe('Who changed what')
		expect(cards[0].category).toBe('compliance')
		expect(cards[0].meta).toBe('3 widgets')
		expect(cards[1].meta).toBe('0 widgets')
		expect(cards[1].category).toBeUndefined()
	})

	it('translates the count label before it fills in the count', async () => {
		axios.get.mockResolvedValue({ data: { results: [{ id: 'd1', title: 'Audit', widgets: [{}, {}] }] } })
		const w = mount(CnReportsPage, {
			props: {
				page: { id: 'Reports', title: 'Reports', config: { cardSource: SOURCE } },
				translate: (key) => (key === '{count} widgets' ? '{count} widgets (nl)' : key),
			},
			global: { mocks: { $router: { push: () => Promise.resolve(), resolve: () => ({ href: '/r' }) } } },
		})
		await flushPromises()

		expect(w.vm.resolvedCards[0].meta).toBe('2 widgets (nl)')
	})

	it('opens the detail route with the object id', async () => {
		axios.get.mockResolvedValue({ data: { results: [{ id: 'd1', title: 'Audit' }] } })
		const w = mountPage({ cardSource: SOURCE })
		await flushPromises()

		expect(w.vm.locationOf(w.vm.resolvedCards[0])).toEqual({ name: 'ReportDetail', params: { id: 'd1' } })
	})

	it('offers a sourced category in the filter even when the config does not declare it', async () => {
		axios.get.mockResolvedValue({ data: { results: [{ id: 'd1', title: 'Audit', category: 'compliance' }] } })
		const w = mountPage({ cardSource: SOURCE })
		await flushPromises()

		expect(w.vm.categoryOptions.map((o) => o.value)).toEqual(['all', 'compliance'])
	})

	it('skips an object without an id or a title', async () => {
		axios.get.mockResolvedValue({ data: { results: [{ title: 'No id' }, { id: 'x' }, null] } })
		const w = mountPage({ cardSource: SOURCE })
		await flushPromises()

		expect(w.vm.resolvedCards).toEqual([])
	})

	it('keeps the declared cards and adds none when the read fails', async () => {
		axios.get.mockRejectedValue(new Error('down'))
		const w = mountPage({ cards: [{ id: 'static', label: 'Static', route: 'Static' }], cardSource: SOURCE })
		await flushPromises()

		expect(w.vm.resolvedCards.map((c) => c.id)).toEqual(['static'])
	})

	it('reads nothing without a route', async () => {
		const w = mountPage({ cardSource: { url: '/x' } })
		await flushPromises()

		expect(axios.get).not.toHaveBeenCalled()
		expect(w.vm.resolvedCards).toEqual([])
	})
})
