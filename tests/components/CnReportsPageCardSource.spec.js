/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A reports page can read its cards from objects (`cardSource`), as
 * OpenRegister's reports page draws one card per report dashboard.
 *
 * @spec openspec/changes/reports-card-source/specs/reports-card-source/spec.md
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), delete: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (p) => p }))
jest.mock('@nextcloud/dialogs', () => ({ __esModule: true, showSuccess: jest.fn(), showError: jest.fn() }))

import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnReportsPage from '../../src/components/CnReportsPage/CnReportsPage.vue'

const CONFIG = {
	cardSource: {
		url: '/apps/openregister/api/objects/reports/dashboard',
		responsePath: 'results',
		fields: { label: 'title', meta: 'widgetCount' },
		route: 'ReportDetail',
	},
}

function mountPage(config = CONFIG) {
	return mount(CnReportsPage, {
		props: { page: { id: 'Reports', title: 'Reports', config } },
		global: { mocks: { $router: { push: () => Promise.resolve(), resolve: ({ name, params }) => ({ href: `/r/${name}/${params ? params.id : ''}` }) } } },
	})
}

beforeEach(() => {
	axios.get.mockReset()
})

describe('CnReportsPage cardSource', () => {
	it('draws one card per object, with the mapped fields, opening the route with its id', async () => {
		axios.get.mockResolvedValue({ data: { results: [
			{ id: 'd1', title: 'Quality', description: 'How good', category: 'ops', widgetCount: 4 },
			{ id: 'd2', title: 'Usage', widgetCount: 2 },
		] } })
		const w = mountPage()
		await flushPromises()

		expect(axios.get).toHaveBeenCalledWith('/apps/openregister/api/objects/reports/dashboard')
		const cards = w.vm.resolvedCards
		expect(cards.map((c) => [c.id, c.label, c.description, c.meta, c.route, c.params])).toEqual([
			['d1', 'Quality', 'How good', '4', 'ReportDetail', { id: 'd1' }],
			['d2', 'Usage', '', '2', 'ReportDetail', { id: 'd2' }],
		])
		expect(w.vm.locationOf(cards[0])).toEqual({ name: 'ReportDetail', params: { id: 'd1' } })
		expect(w.vm.hrefFor(cards[0])).toBe('/r/ReportDetail/d1')
	})

	it('reads the source when CnPageRenderer hands it over as a flattened prop, without a page', async () => {
		axios.get.mockResolvedValue({ data: { results: [{ id: 'd1', title: 'Quality' }] } })
		const w = mount(CnReportsPage, {
			props: { cardSource: CONFIG.cardSource },
			global: { mocks: { $router: { push: () => Promise.resolve(), resolve: () => ({ href: '/x' }) } } },
		})
		await flushPromises()

		expect(w.vm.resolvedCards.map((c) => c.id)).toEqual(['d1'])
	})

	it('keeps the declared cards next to the object cards', async () => {
		axios.get.mockResolvedValue({ data: { results: [{ id: 'd1', title: 'Quality' }] } })
		const w = mountPage({ ...CONFIG, cards: [{ id: 'own', label: 'Own', route: 'Own' }] })
		await flushPromises()

		expect(w.vm.resolvedCards.map((c) => c.id)).toEqual(['own', 'd1'])
	})

	it('shows no card, and no error, when there are no objects or the read fails', async () => {
		axios.get.mockResolvedValueOnce({ data: { results: [] } })
		const empty = mountPage()
		await flushPromises()
		expect(empty.vm.resolvedCards).toEqual([])

		axios.get.mockRejectedValueOnce(new Error('down'))
		const failed = mountPage()
		await flushPromises()
		expect(failed.vm.resolvedCards).toEqual([])
	})

	it('ignores a source without a url or a route', async () => {
		mountPage({ cardSource: { route: 'ReportDetail' } })
		mountPage({ cardSource: { url: '/x' } })
		await flushPromises()

		expect(axios.get).not.toHaveBeenCalled()
	})

	it('counts a list in meta and words it with countLabel', async () => {
		axios.get.mockResolvedValue({ data: { results: [
			{ id: 'd1', title: 'Quality', widgets: [{}, {}, {}] },
		] } })
		const w = mountPage({ cardSource: { ...CONFIG.cardSource, fields: { label: 'title', meta: 'widgets' }, countLabel: 'Widgets: {count}' } })
		await flushPromises()
		expect(w.vm.resolvedCards.map((c) => c.meta)).toEqual(['Widgets: 3'])
	})
	it('prints each card\'s meta line in the default grid, and no meta element for a card without one', async () => {
		axios.get.mockResolvedValue({ data: { results: [
			{ id: 'd1', title: 'Quality', widgets: [{ type: 'kpi' }, { type: 'chart' }, { type: 'table' }] },
			{ id: 'd2', title: 'Usage' },
		] } })
		const w = mountPage({ cardSource: { ...CONFIG.cardSource, fields: { label: 'title', meta: 'widgets' }, countLabel: 'Widgets: {count}' } })
		await flushPromises()

		const cards = w.findAll('[data-testid="cn-report-card"]')
		expect(cards).toHaveLength(2)
		expect(cards[0].find('[data-testid="cn-report-card-meta"]').text()).toBe('Widgets: 3')
		expect(cards[1].find('[data-testid="cn-report-card-meta"]').exists()).toBe(false)
	})
})

describe('CnReportsPage cardSource without a route', () => {
	const actions = [{ id: 'run', label: 'Run', type: 'api-call', url: '/r/@objectId/run' }]
	const source = { url: '/api/profiles', responsePath: 'results', fields: { label: 'name', description: 'note', category: 'kind' } }

	it('draws a card per row that opens nothing and offers the card actions with the row id', async () => {
		axios.get.mockResolvedValue({ data: { results: [{ id: 'p1', name: 'One', note: 'a', kind: 'mine' }, { id: 'p2', name: 'Two' }, { id: 'p3', name: 'Three' }] } })
		const w = mountPage({ cardSource: source, cardActions: actions })
		await flushPromises()

		const cards = w.vm.resolvedCards
		expect(cards.map((c) => [c.id, c.label, c.description, c.category])).toEqual([['p1', 'One', 'a', 'mine'], ['p2', 'Two', '', undefined], ['p3', 'Three', '', undefined]])
		expect(w.vm.hrefFor(cards[0])).toBeUndefined()
		expect(w.vm.actionsFor(cards[1]).map((a) => a.id)).toEqual(['run'])
	})

	it('keeps the declared cards when the read fails', async () => {
		axios.get.mockRejectedValue(new Error('down'))
		const w = mountPage({ cards: [{ id: 'own', label: 'Own', route: 'Own' }], cardSource: source, cardActions: actions })
		await flushPromises()

		expect(w.vm.resolvedCards.map((c) => c.id)).toEqual(['own'])
	})

	it('reads nothing without a route and without card actions', async () => {
		mountPage({ cardSource: source })
		await flushPromises()

		expect(axios.get).not.toHaveBeenCalled()
	})
})
