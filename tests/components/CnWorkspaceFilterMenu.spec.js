/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A bar with `filtersMenu: true` puts its filter controls (`filter: true`)
 * behind one "Filters (N)" button whose popover holds them and a clear
 * button, as board PqMyWork draws My work's Filters menu; the other controls
 * (lens chips, switch, sort) stay in the bar's row.
 */

import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import CnWorkspaceFilterWidget from '../../src/components/CnWorkspaceFilterWidget/CnWorkspaceFilterWidget.vue'

const PRIORITIES = [
	{ value: 'urgent', label: 'Urgent' },
	{ value: 'high', label: 'High' },
	{ value: 'normal', label: 'Normal' },
]

const BAR = {
	layout: 'bar',
	filtersMenu: true,
	controls: [
		{ style: 'chips', label: 'Lens', writes: '@workspace.lens', default: 'all', filter: true, options: [{ value: 'all', label: 'All' }, { value: 'tickets', label: 'Tickets' }] },
		{ style: 'select', label: 'Priority', multiple: true, writes: '@workspace.priority', urlKey: 'priority', filter: true, options: PRIORITIES },
		{ style: 'select', label: 'Pipeline', writes: '@workspace.pipeline', urlKey: 'pipeline', filter: true, allLabel: 'All pipelines', options: [{ value: 'p1', label: 'Sales' }] },
		{ style: 'select', label: 'Sorting', writes: '@workspace.sort', default: 'deadline', align: 'end', options: [{ value: 'deadline', label: 'Deadline' }] },
	],
}

/**
 * @param {object} content The widget content.
 * @param {object} start The workspace to start from.
 * @param {object} query The address query.
 * @return {{wrapper: object, workspace: object, router: object}}
 */
function mountBar(content, start = {}, query = {}) {
	const workspace = ref({ ...start })
	const router = { replace: jest.fn(() => Promise.resolve()) }
	const wrapper = mount(CnWorkspaceFilterWidget, {
		props: { content },
		global: {
			provide: { cnWorkspaceContext: workspace, cnTranslate: (key) => key },
			mocks: { $route: { query }, $router: router },
			stubs: {
				NcSelect: { props: ['modelValue', 'options', 'multiple'], template: '<div class="select" />' },
				CnSegmentedControl: { props: ['modelValue', 'options'], template: '<div class="chips" />' },
				NcButton: { props: ['disabled'], emits: ['click'], template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot /></button>' },
				NcPopover: { template: '<div class="popover"><slot name="trigger" /><div class="popover-body"><slot /></div></div>' },
			},
		},
	})
	return { wrapper, workspace, router }
}

describe('a bar with a Filters menu', () => {
	it('keeps the filter controls out of the row and in the popover', async () => {
		const { wrapper } = mountBar(BAR)
		await flushPromises()
		const rowLabels = wrapper.vm.barRowControls.map((control) => control.label)
		expect(rowLabels).toEqual(['Lens', 'Sorting'])
		const menuLabels = wrapper.vm.barMenuControls.map((control) => control.label)
		expect(menuLabels).toEqual(['Priority', 'Pipeline'])
		expect(wrapper.vm.barMenuControls.every((control) => control.inline === false)).toBe(true)
		const panel = wrapper.find('[data-testid="cn-workspace-filter-menu-panel"]')
		expect(panel.exists()).toBe(true)
		expect(panel.findAll('.select').length).toBe(2)
		expect(panel.text()).toContain('Priority')
		expect(panel.text()).toContain('Pipeline')
	})

	it('names the button Filters, and Filters (N) while N filters are set', async () => {
		const { wrapper, workspace } = mountBar(BAR)
		await flushPromises()
		const button = () => wrapper.find('[data-testid="cn-workspace-filter-menu-button"]')
		expect(button().text()).toBe('Filters')
		expect(wrapper.find('[data-testid="cn-workspace-filter-menu-clear"]').attributes('disabled')).toBeDefined()

		workspace.value = { ...workspace.value, priority: 'urgent,high', pipeline: 'p1' }
		await flushPromises()
		expect(button().text()).toBe('Filters (3)')
		expect(wrapper.find('[data-testid="cn-workspace-filter-menu-clear"]').attributes('disabled')).toBeUndefined()
	})

	it('clears every filter from the popover and leaves the others', async () => {
		const { wrapper, workspace, router } = mountBar(BAR, { priority: 'urgent', pipeline: 'p1', sort: 'deadline' }, { priority: 'urgent', pipeline: 'p1' })
		await flushPromises()
		await wrapper.find('[data-testid="cn-workspace-filter-menu-clear"]').trigger('click')
		expect(workspace.value.priority).toBe('')
		expect(workspace.value.pipeline).toBe('')
		expect(workspace.value.sort).toBe('deadline')
		expect(router.replace).toHaveBeenCalledWith({ query: {} })
		expect(wrapper.find('[data-testid="cn-workspace-filter-clear"]').exists()).toBe(false)
	})

	it('draws every control in the row without filtersMenu', async () => {
		const { wrapper } = mountBar({ ...BAR, filtersMenu: false })
		await flushPromises()
		expect(wrapper.vm.barRowControls.length).toBe(4)
		expect(wrapper.find('[data-testid="cn-workspace-filter-menu"]').exists()).toBe(false)
	})
})

describe('a select in the Filters popover', () => {
	it('opens its options inside the popover and names itself once', async () => {
		const workspace = ref({})
		const wrapper = mount(CnWorkspaceFilterWidget, {
			props: { content: { style: 'select', label: 'Priority', multiple: true, writes: '@workspace.priority', filter: true, inFiltersMenu: true, options: PRIORITIES } },
			global: {
				provide: { cnWorkspaceContext: workspace, cnTranslate: (key) => key },
				mocks: { $route: { query: {} }, $router: { replace: jest.fn(() => Promise.resolve()) } },
				stubs: {
					NcSelect: { props: ['appendToBody', 'inputLabel', 'labelOutside'], template: '<div class="select" :data-append="String(appendToBody)" :data-input-label="inputLabel" :data-label-outside="String(labelOutside)" />' },
				},
			},
		})
		await flushPromises()
		const select = wrapper.find('.select')
		expect(select.attributes('data-append')).toBe('false')
		expect(select.attributes('data-input-label')).toBe('')
		expect(select.attributes('data-label-outside')).toBe('true')
		expect(wrapper.find('.cn-workspace-filter-widget__label').text()).toBe('Priority')
	})
})
