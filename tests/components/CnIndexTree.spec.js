/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The index page's tree view for a schema with a hierarchy (openregister
 * records-tree-view 2.3): one level per request, a branch loaded when it is
 * opened, a chosen record opened as a row click, and the `tree` segment
 * offered only where a hierarchy is declared.
 *
 * @spec openspec/changes/records-tree-view/specs/saved-search-views/spec.md#requirement-a-saved-view-can-present-hierarchical-records-as-a-tree
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'
import CnIndexTree from '../../src/components/CnIndexPage/CnIndexTree.vue'
import { hierarchyParentField, treeNodes } from '../../src/components/CnIndexPage/indexTree.js'

const departments = {
	id: 7,
	slug: 'department',
	title: 'Department',
	properties: { name: { type: 'string' }, parent: { type: 'string' } },
	configuration: { 'x-openregister-hierarchy': { parent: 'parent' }, objectNameField: 'name' },
}

const level = {
	roots: [
		{ id: 'org', name: 'Organisation', '@self': { id: 'org', childCount: 2 } },
		{ id: 'hidden', name: 'Field office', '@self': { id: 'hidden', childCount: 0, parentHidden: true } },
	],
	org: [
		{ id: 'hr', name: 'HR', '@self': { id: 'hr', childCount: 0 } },
		{ id: 'it', name: 'IT', '@self': { id: 'it', childCount: 0 } },
	],
}

/**
 * A tree over the department fixture, recording each request's parameters.
 *
 * @param {Array<object>} calls Receives the parameters of each request.
 * @return {object} The wrapper.
 */
function mountTree(calls) {
	return mount(CnIndexTree, {
		props: {
			register: 'organisation',
			schema: departments,
			labelField: 'name',
			fetchLevel: async (params) => {
				calls.push(params)
				return params._roots ? level.roots : level[params.parent] || []
			},
		},
	})
}

describe('CnIndexTree', () => {
	it('loads only the roots, with child counts, and marks a root whose parent is hidden', async () => {
		const calls = []
		const wrapper = mountTree(calls)
		await flushPromises()

		expect(calls).toEqual([{ _roots: true, _childCount: true, _limit: 50, _page: 1 }])
		expect(wrapper.text()).toContain('Organisation')
		expect(wrapper.text()).toContain('Parent not visible to you')
		expect(wrapper.text()).not.toContain('HR')
	})

	it('loads a branch, by the parent property, the first time it is opened', async () => {
		const calls = []
		const wrapper = mountTree(calls)
		await flushPromises()

		await wrapper.find('[data-node-id="org"] .cn-tree-node__toggle').trigger('click')
		await flushPromises()

		expect(calls[1]).toEqual({ parent: 'org', _childCount: true, _limit: 50, _page: 1 })
		expect(wrapper.text()).toContain('HR')
		expect(wrapper.text()).toContain('IT')
	})

	it('emits open with the record when a node is chosen', async () => {
		const wrapper = mountTree([])
		await flushPromises()

		await wrapper.find('[data-node-id="org"] > .cn-tree-node__row').trigger('click')

		expect(wrapper.emitted('open')[0][0]).toMatchObject({ id: 'org', name: 'Organisation' })
	})

	it('reads the parent property from the schema and gives a node with children a placeholder', () => {
		expect(hierarchyParentField(departments)).toBe('parent')
		expect(hierarchyParentField({ configuration: {} })).toBeNull()
		const [org, office] = treeNodes(level.roots, 'name')
		expect(org.children).toHaveLength(1)
		expect(org.children[0].placeholder).toBe(true)
		expect(office.children).toEqual([])
	})
})

describe('CnIndexPage tree segment', () => {
	/**
	 * An index page with the tree among its modes.
	 *
	 * @param {object} props Extra props.
	 * @return {object} The wrapper.
	 */
	function mountPage(props) {
		// propsData, so the page sees its rows as provided and does not fetch them itself.
		return mount(CnIndexPage, {
			propsData: { title: 'Departments', objects: [], availableViewModes: ['table', 'cards', 'tree'], ...props },
			global: {
				mocks: { $router: { push: jest.fn() }, $route: { query: {}, name: 'Departments' } },
				stubs: {
					CnActionsBar: true,
					CnSavedViewsControl: true,
					CnBuildiqEditButton: true,
					CnDataTable: true,
					CnCardGrid: true,
					CnPagination: true,
					CnContextMenu: true,
					CnRowActions: true,
					CnIndexSidebar: true,
					CnIndexTree: true,
				},
			},
		})
	}

	it('offers the tree for a schema with a hierarchy and a register', () => {
		const wrapper = mountPage({ schema: departments, register: 'organisation' })
		expect(wrapper.vm.effectiveToggleModes).toContain('tree')
	})

	it('does not offer it without a hierarchy, or without a register', () => {
		expect(mountPage({ schema: { ...departments, configuration: {} }, register: 'organisation' }).vm.effectiveToggleModes).not.toContain('tree')
		expect(mountPage({ schema: departments }).vm.effectiveToggleModes).not.toContain('tree')
	})

	it('renders the tree in tree mode and opens a chosen record as a row click', async () => {
		const wrapper = mountPage({ schema: departments, register: 'organisation', viewMode: 'tree' })
		const tree = wrapper.findComponent({ name: 'CnIndexTree' })
		expect(tree.exists()).toBe(true)
		const record = { id: 'hr', name: 'HR' }
		tree.vm.$emit('open', record)
		await wrapper.vm.$nextTick()
		expect(wrapper.emitted('row-click')?.[0]?.[0]).toEqual(record)
	})
})
