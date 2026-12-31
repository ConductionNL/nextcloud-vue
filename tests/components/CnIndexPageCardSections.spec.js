/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The cards view under `rowGroups`: one grid per section, each under a heading
 * with its row count, and rows without a value under the configured heading.
 *
 * @spec openspec/changes/index-grouping/specs/index-page/spec.md#requirement-an-index-page-shows-its-cards-under-headings-by-a-field
 */
import { mount } from '@vue/test-utils'
import CnCardGrid from '../../src/components/CnCardGrid/CnCardGrid.vue'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

const objects = [
	{ id: 1, title: 'Alpha', portfolio: 'Web' },
	{ id: 2, title: 'Beta', portfolio: 'Mobile' },
	{ id: 3, title: 'Gamma', portfolio: 'Web' },
	{ id: 4, title: 'Loose', portfolio: null },
]

function mountPage(extra = {}) {
	return mount(CnIndexPage, {
		propsData: {
			title: 'Projects',
			schema: { title: 'Project', properties: { title: { title: 'Name' }, portfolio: { title: 'Portfolio' } } },
			objects,
			viewMode: 'cards',
			...extra,
		},
		global: {
			mocks: { $router: { push: jest.fn() }, $route: { query: {}, name: 'Projects' } },
			stubs: { CnActionsBar: true, CnPagination: true, CnCardGrid: true, CnContextMenu: true, CnIndexSidebar: true },
		},
	})
}

const titles = (wrapper) => Array.from(wrapper.findAll('[data-testid="cn-card-group"]')).map((h) => h.text().replace(/\s+/g, ' '))
const gridObjects = (wrapper) => wrapper.findAllComponents(CnCardGrid).map((grid) => grid.props('objects').map((o) => o.id))

describe('CnIndexPage cards under headings', () => {
	it('draws one grid and no heading without rowGroups', () => {
		const wrapper = mountPage()

		expect(gridObjects(wrapper)).toEqual([[1, 2, 3, 4]])
		expect(titles(wrapper)).toEqual([])
	})

	it('draws one grid per value under a heading with its count, ungrouped rows last', () => {
		const wrapper = mountPage({ rowGroups: { field: 'portfolio', ungroupedTitle: 'No portfolio' } })

		expect(titles(wrapper)).toEqual(['Web 2', 'Mobile 1', 'No portfolio 1'])
		expect(gridObjects(wrapper)).toEqual([[1, 3], [2], [4]])
	})

	it('names a group from its inline record and keeps a row once', () => {
		const wrapper = mountPage({
			rowGroups: { field: 'portfolio', groups: [{ id: 'Mobile', title: 'Mobile apps' }, { id: 'Web', title: 'Websites' }] },
		})

		expect(titles(wrapper)).toEqual(['Mobile apps 1', 'Websites 2', 'No group 1'])
		expect(gridObjects(wrapper).flat().sort()).toEqual([1, 2, 3, 4])
	})
})
