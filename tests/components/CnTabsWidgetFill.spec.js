/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A tab can be one registered component over the whole panel
 * (`{ widget: '<registered type>', fill: true }`). The component gets the
 * record, its id and the route params, and no heading is drawn above it.
 *
 * @spec openspec/changes/page-shell-custom-widget/specs/page-shell/spec.md#requirement-a-tab-can-be-one-registered-component-over-the-whole-panel
 */
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnTabsWidget from '../../src/components/CnTabsWidget/CnTabsWidget.vue'

const BoardEditor = { name: 'BoardEditor', template: '<div class="board-editor" />' }

/**
 * @param {Array} tabs The `content.tabs`.
 * @param {object} [extra] More props.
 * @return {object} The wrapper.
 */
function mountTabs(tabs, extra = {}) {
	return mount(CnTabsWidget, {
		props: {
			content: { tabs },
			availableWidgets: [{ id: 'w-notes', type: 'text', title: 'Notes' }],
			objectId: '12',
			objectData: { id: '12', title: 'Project twelve' },
			cnRegistry: { BoardEditor },
			...extra,
		},
		global: {
			mocks: { $route: { name: 'project', params: { id: '12', tab: 'board' }, query: {} } },
			stubs: { CnDetailWidgetHost: { name: 'CnDetailWidgetHost', props: ['widget', 'chrome'], template: '<div class="host">{{ widget.id }}</div>' } },
		},
	})
}

describe('CnTabsWidget fill tab', () => {
	const tabs = [
		{ id: 'board', label: 'Board', widget: 'BoardEditor', fill: true },
		{ id: 'notes', widgetId: 'w-notes', label: 'Notes' },
	]

	it('resolves a tab that names a registered component', () => {
		const w = mountTabs(tabs)
		const [board] = w.vm.resolvedTabs
		expect(board.fill).toBe(true)
		expect(board.widget.type).toBe('BoardEditor')
		expect(board.widget.id).toBe('board')
	})

	it('hands the component the record, its id and the route params', () => {
		const w = mountTabs(tabs)
		const { props } = w.vm.resolvedTabs[0].widget
		expect(props.objectId).toBe('@objectId')
		expect(props.object).toEqual({ id: '12', title: 'Project twelve' })
		expect(props.routeParams).toEqual({ id: '12', tab: 'board' })
	})

	it('lets the tab\'s own props win', () => {
		const w = mountTabs([{ id: 'board', widget: 'BoardEditor', fill: true, props: { mode: 'compact', routeParams: { id: '7' } } }])
		const { props } = w.vm.resolvedTabs[0].widget
		expect(props.mode).toBe('compact')
		expect(props.routeParams).toEqual({ id: '7' })
	})

	it('draws the component bare in a full-size panel, without a heading', async () => {
		const w = mountTabs(tabs)
		await nextTick()
		const fill = w.find('[data-testid="cn-tabs-widget-fill"]')
		expect(fill.exists()).toBe(true)
		const host = fill.findComponent({ name: 'CnDetailWidgetHost' })
		expect(host.props('chrome')).toBe('bare')
		expect(host.text()).toBe('board')
		expect(w.find('[data-testid="cn-tabs-widget-panel-heading"]').exists()).toBe(false)
	})

	it('leaves a tab that names an unregistered component without a widget', () => {
		const w = mountTabs([{ id: 'board', widget: 'Missing', fill: true }])
		expect(w.vm.resolvedTabs[0].widget).toBeNull()
	})

	it('keeps an ordinary tab out of fill mode', () => {
		const w = mountTabs(tabs)
		expect(w.vm.resolvedTabs[1].fill).toBe(false)
	})
})
