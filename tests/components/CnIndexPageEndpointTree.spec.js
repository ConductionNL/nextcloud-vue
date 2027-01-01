/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An endpoint index whose answer nests its rows (`sourceConfig.childrenPath`)
 * draws them as a tree that opens and closes, lists the same rows flat in the
 * table, and opens a chosen row as a row click (nextcloud-vue#3914).
 */
const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}`, generateOcsUrl: (url) => `/ocs${url}` }))

import { flushPromises, mount } from '@vue/test-utils'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'
import CnIndexTree from '../../src/components/CnIndexPage/CnIndexTree.vue'
import { nestedTreeNodes } from '../../src/components/CnIndexPage/indexTree.js'
import { resolveIndexSource } from '../../src/composables/indexSources.js'

const accounts = [
	{
		id: 'B',
		code: 'B',
		name: 'Balance',
		children: [
			{ id: 'BIva', code: 'BIva', name: 'Intangible assets', children: [] },
			{
				id: 'BMva',
				code: 'BMva',
				name: 'Tangible assets',
				children: [{ id: 'BMvaBeg', code: 'BMvaBeg', name: 'Buildings', children: [] }],
			},
		],
	},
	{ id: 'W', code: 'W', name: 'Profit and loss', children: [] },
]

const sourceConfig = { url: '/apps/shillinq/api/v1/accounts/hierarchy', rowsPath: 'accounts', childrenPath: 'children', labelField: 'name' }

/**
 * An endpoint index over the account tree.
 *
 * @param {object} props Extra props.
 * @return {object} The wrapper.
 */
function mountPage(props = {}) {
	return mount(CnIndexPage, {
		props: {
			title: 'Chart of accounts',
			entitySource: 'endpoint',
			sourceConfig,
			availableViewModes: ['table', 'tree'],
			viewMode: 'tree',
			...props,
		},
		global: {
			mocks: { $router: { push: jest.fn() }, $route: { query: {}, params: {}, name: 'ChartOfAccounts' } },
			stubs: { CnActionsBar: true, CnPagination: true, CnContextMenu: true, CnIndexSidebar: true, CnSavedViewsControl: true, CnBuildiqEditButton: true, RouterLink: true },
		},
	})
}

describe('an endpoint index with childrenPath', () => {
	beforeEach(() => {
		mockGet.mockReset()
		mockGet.mockResolvedValue({ data: { accounts } })
	})

	it('offers the tree and draws the roots, each branch with an open/close control', async () => {
		const wrapper = mountPage()
		await flushPromises()

		expect(wrapper.vm.effectiveToggleModes).toContain('tree')
		const tree = wrapper.findComponent(CnIndexTree)
		expect(tree.exists()).toBe(true)
		expect(wrapper.text()).toContain('Balance')
		expect(wrapper.text()).toContain('Profit and loss')
		expect(wrapper.text()).not.toContain('Tangible assets')
		expect(wrapper.find('[data-node-id="B"] .cn-tree-node__toggle:not(.cn-tree-node__toggle--leaf)').exists()).toBe(true)
		expect(wrapper.find('[data-node-id="W"] .cn-tree-node__toggle--leaf').exists()).toBe(true)
		expect(mockGet).toHaveBeenCalledTimes(1)
		expect(mockGet.mock.calls[0][1].params).not.toHaveProperty('childrenPath')
		expect(mockGet.mock.calls[0][1].params).not.toHaveProperty('labelField')
	})

	it('opens a branch without another request and keeps it open while the page stays loaded', async () => {
		const wrapper = mountPage()
		await flushPromises()

		await wrapper.find('[data-node-id="B"] .cn-tree-node__toggle').trigger('click')
		await flushPromises()
		expect(wrapper.text()).toContain('Tangible assets')
		expect(mockGet).toHaveBeenCalledTimes(1)

		wrapper.unmount()
		const again = mountPage()
		await flushPromises()
		expect(again.text()).toContain('Tangible assets')
		expect(again.text()).not.toContain('Buildings')
	})

	it('opens a branch with the arrow keys', async () => {
		const wrapper = mountPage({ sourceConfig: { ...sourceConfig, url: '/apps/shillinq/api/v1/accounts/keys' } })
		await flushPromises()

		const row = wrapper.find('[data-node-id="B"] > .cn-tree-node__row')
		await row.trigger('keydown', { key: 'ArrowRight' })
		await flushPromises()
		expect(wrapper.text()).toContain('Intangible assets')

		await wrapper.find('[data-node-id="B"] > .cn-tree-node__row').trigger('keydown', { key: 'ArrowLeft' })
		await flushPromises()
		expect(wrapper.text()).not.toContain('Intangible assets')
	})

	it('emits a row click with the row when a node is chosen', async () => {
		const wrapper = mountPage({ sourceConfig: { ...sourceConfig, url: '/apps/shillinq/api/v1/accounts/click' } })
		await flushPromises()

		await wrapper.find('[data-node-id="W"] > .cn-tree-node__row').trigger('click')
		await flushPromises()

		expect(wrapper.emitted('row-click')?.[0]?.[0]).toMatchObject({ id: 'W', name: 'Profit and loss' })
	})

	it('lists the same rows flat in the table, parents before their children', async () => {
		const wrapper = mountPage({ viewMode: 'table', columns: [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Name' }] })
		await flushPromises()

		const table = wrapper.findComponent({ name: 'CnDataTable' })
		expect(table.props('rows').map((row) => row.id)).toEqual(['B', 'BIva', 'BMva', 'BMvaBeg', 'W'])
	})
})

describe('the endpoint source with childrenPath', () => {
	beforeEach(() => {
		mockGet.mockReset()
		mockGet.mockResolvedValue({ data: { accounts } })
	})

	it('keeps the nested roots for the tree and counts every row', async () => {
		const source = resolveIndexSource('endpoint', sourceConfig, {})
		await source.load({ ...sourceConfig })

		expect(source.tree().map((row) => row.id)).toEqual(['B', 'W'])
		expect(source.rows()).toHaveLength(5)
		expect(source.total()).toBe(5)
	})

	it('keeps no tree without childrenPath', async () => {
		const { childrenPath, ...flat } = sourceConfig
		const source = resolveIndexSource('endpoint', flat, {})
		await source.load({ ...flat })

		expect(source.tree()).toEqual([])
		expect(source.rows().map((row) => row.id)).toEqual(['B', 'W'])
		expect(childrenPath).toBe('children')
	})
})

describe('nestedTreeNodes', () => {
	it('builds every level at once, with the label field and an id from the place of a row without one', () => {
		const nodes = nestedTreeNodes([{ name: 'Root', kids: [{ name: 'Leaf' }] }, null], 'kids', 'name')

		expect(nodes).toHaveLength(1)
		expect(nodes[0]).toMatchObject({ id: '#0', label: 'Root', childCount: 1 })
		expect(nodes[0].children[0]).toMatchObject({ id: '#0.0', label: 'Leaf', childCount: 0, children: [] })
		expect(nodes[0].children[0].placeholder).toBeUndefined()
	})
})
