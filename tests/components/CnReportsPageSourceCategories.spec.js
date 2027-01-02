/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A category that only a sourced card names (`cardSource`) is a category of
 * the reports page: the filter offers it and the board look gives it a section.
 *
 * @spec openspec/changes/reports-source-categories/specs/reports-source-categories/spec.md
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), delete: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (p) => p }))
jest.mock('@nextcloud/dialogs', () => ({ __esModule: true, showSuccess: jest.fn(), showError: jest.fn() }))

import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnReportsPage from '../../src/components/CnReportsPage/CnReportsPage.vue'

const SOURCE = { url: '/api/dashboards', responsePath: 'results', route: 'ReportDetail' }

function mountPage(config, look = undefined) {
	return mount(CnReportsPage, {
		props: { page: { id: 'Reports', title: 'Reports', config } },
		global: {
			provide: look ? { cnLook: look } : {},
			mocks: { $router: { push: () => Promise.resolve(), resolve: ({ name }) => ({ href: `/r/${name}` }) } },
			stubs: { CnIcon: { props: ['name'], template: '<i />' } },
		},
	})
}

beforeEach(() => {
	axios.get.mockReset()
})

describe('CnReportsPage: categories only sourced cards name', () => {
	it('offers a category only the objects name in the filter, labelled with its key', async () => {
		axios.get.mockResolvedValue({ data: { results: [
			{ id: 'd1', title: 'Quality', category: 'compliance' },
			{ id: 'd2', title: 'Usage', category: 'ops' },
		] } })
		const w = mountPage({ cardSource: SOURCE })
		await flushPromises()

		expect(w.vm.categoryOptions.map((o) => [o.value, o.label])).toEqual([
			['all', 'All categories'],
			['compliance', 'compliance'],
			['ops', 'ops'],
		])
		expect(w.vm.categoryName(w.vm.resolvedCards[0])).toBe('compliance')
	})

	it('keeps the declared label and order, and adds the undeclared category after them', async () => {
		axios.get.mockResolvedValue({ data: { results: [
			{ id: 'd1', title: 'Quality', category: 'compliance' },
			{ id: 'd2', title: 'Usage', category: 'ops' },
		] } })
		const w = mountPage({ cardSource: SOURCE, categories: { ops: 'Operational' } })
		await flushPromises()

		expect(w.vm.categoryOptions.map((o) => [o.value, o.label])).toEqual([
			['all', 'All categories'],
			['ops', 'Operational'],
			['compliance', 'compliance'],
		])
	})

	it('gives the undeclared category its own board section instead of the loose one', async () => {
		axios.get.mockResolvedValue({ data: { results: [
			{ id: 'd1', title: 'Quality', category: 'compliance' },
		] } })
		const w = mountPage({ cardSource: SOURCE, cards: [{ id: 'x', label: 'Overview', route: 'Overview' }] }, 'board')
		await flushPromises()

		expect(w.vm.boardSections.map((s) => [s.key, s.label, s.cards.map((c) => c.id)])).toEqual([
			['__none', '', ['x']],
			['compliance', 'compliance', ['d1']],
		])
	})

	it('does not turn an unknown category of a declared card into a category', async () => {
		axios.get.mockResolvedValue({ data: { results: [] } })
		const w = mountPage({ cardSource: SOURCE, cards: [{ id: 'own', label: 'Own', route: 'Own', category: 'stray' }] })
		await flushPromises()

		expect(w.vm.categoryOptions.map((o) => o.value)).toEqual(['all'])
	})
})
