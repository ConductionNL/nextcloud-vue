/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * The ⋯ menu's fixed order (widget-chrome REQ-WCH-002) and the Customize /
 * Hide widget items (REQ-WCH-003): own actions first, then Refresh,
 * Customize widget, Hide widget, one separator, then Documentation,
 * Request a feature, Report a bug.
 *
 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md#requirement-the-menu-has-a-fixed-order
 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md#requirement-configure-and-hide-a-widget-from-its-menu
 */

import { mount } from '@vue/test-utils'
import CnActionsMenu from '../../src/components/CnActionsMenu/CnActionsMenu.vue'

jest.mock('@nextcloud/event-bus', () => ({
	emit: jest.fn(),
	subscribe: jest.fn(),
	unsubscribe: jest.fn(),
}))

const stubs = {
	NcActions: { name: 'NcActions', inheritAttrs: false, template: '<div class="menu"><slot /></div>' },
	NcActionButton: { name: 'NcActionButton', inheritAttrs: false, template: '<button class="item" :data-testid="$attrs[\'data-testid\']" @click="$emit(\'click\', $event)"><slot /></button>' },
	NcActionLink: { name: 'NcActionLink', inheritAttrs: false, props: ['href'], template: '<a class="item" :data-testid="$attrs[\'data-testid\']" :href="href"><slot /></a>' },
	NcActionSeparator: { name: 'NcActionSeparator', template: '<hr class="sep">' },
	DotsHorizontal: true,
	Refresh: true,
	TuneVariant: true,
	EyeOffOutline: true,
	LightbulbOutline: true,
	BookOpenVariant: true,
	BugOutline: true,
}

/**
 * Mount the menu with docs and feature requests configured.
 *
 * @param {object} propsData Extra props.
 * @param {object} slots Slots.
 * @return {object} The wrapper.
 */
function mountMenu(propsData = {}, slots = {}) {
	return mount(CnActionsMenu, {
		propsData: { widgetId: 'w1', title: 'Klanttickets', surface: 'widget:w1', documentationUrl: 'https://docs.example.test', ...propsData },
		slots,
		stubs,
		mocks: { $route: { name: 'Dashboard' } },
		provide: { cnAppId: 'launchpad', cnFeatureRequestRepo: 'ConductionNL/launchpad' },
	})
}

/**
 * The menu as a list of labels, with '---' for a separator.
 *
 * @param {object} wrapper The mounted menu.
 * @return {string[]} The items in order.
 */
function order(wrapper) {
	return wrapper.findAll('.menu > *').map((node) => (node.classes('sep') ? '---' : node.text()))
}

describe('CnActionsMenu — fixed order', () => {
	it('lists a dashboard list widget as Refresh, Customize, Hide, separator, help', () => {
		const wrapper = mountMenu({ showConfigure: true, showHide: true })
		expect(order(wrapper)).toEqual([
			'Refresh',
			'Customize widget',
			'Hide widget',
			'---',
			'Documentation',
			'Request a feature',
			'Report a bug',
		])
	})

	it('puts the widget\'s own actions first, above Refresh', () => {
		const wrapper = mountMenu({}, {
			'primary-items': '<button class="item">New task</button><hr class="sep">',
		})
		expect(order(wrapper).slice(0, 3)).toEqual(['New task', '---', 'Refresh'])
	})

	it('leaves Customize and Hide out by default', () => {
		const wrapper = mountMenu()
		expect(wrapper.find('[data-testid="cn-actions-menu-action-configure"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-actions-menu-action-hide"]').exists()).toBe(false)
		expect(order(wrapper)).toEqual(['Refresh', '---', 'Documentation', 'Request a feature', 'Report a bug'])
	})

	it('draws no separator when the group above the help items is empty', () => {
		const wrapper = mountMenu({ showRefresh: false })
		expect(order(wrapper)).toEqual(['Documentation', 'Request a feature', 'Report a bug'])
	})

	it('emits configure and hide with the widget id and title', async () => {
		const wrapper = mountMenu({ showConfigure: true, showHide: true })
		const items = wrapper.findAll('button.item')
		await items.find((b) => b.text() === 'Customize widget').trigger('click')
		await items.find((b) => b.text() === 'Hide widget').trigger('click')
		expect(wrapper.emitted('configure')[0][0]).toEqual({ widgetId: 'w1', title: 'Klanttickets' })
		expect(wrapper.emitted('hide')[0][0]).toEqual({ widgetId: 'w1', title: 'Klanttickets' })
	})
})
