/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * A widget's own actions lead its ⋯ menu, followed by one separator
 * (widget-chrome REQ-WCH-001).
 *
 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md
 */

import { mount } from '@vue/test-utils'
import CnWidgetWrapper from '@/components/CnWidgetWrapper/CnWidgetWrapper.vue'

jest.mock('@nextcloud/event-bus', () => ({
	emit: jest.fn(),
	subscribe: jest.fn(),
	unsubscribe: jest.fn(),
}))

const stubs = {
	NcActions: { name: 'NcActions', inheritAttrs: false, template: '<div class="menu"><slot /></div>' },
	NcActionButton: { name: 'NcActionButton', inheritAttrs: false, template: '<button class="item" :data-testid="$attrs[\'data-testid\']" @click="$emit(\'click\', $event)"><slot /></button>' },
	NcActionLink: { name: 'NcActionLink', inheritAttrs: false, props: ['href'], template: '<a class="item" :href="href"><slot /></a>' },
	NcActionSeparator: { name: 'NcActionSeparator', template: '<hr class="sep">' },
	CnIcon: true,
}

/**
 * Mount a wrapper with the given menu actions.
 *
 * @param {Array<object>} menuActions The resolved actions.
 * @return {object} The wrapper.
 */
function mountWrapper(menuActions) {
	return mount(CnWidgetWrapper, {
		props: { title: 'Mijn taken', widgetId: 'tasks', menuActions, showRefresh: true },
		global: { stubs, mocks: { $route: { name: 'Dashboard' } }, provide: { cnAppId: 'launchpad', cnFeatureRequestRepo: 'ConductionNL/launchpad' } },
	})
}

/**
 * The menu as labels, with '---' for a separator.
 *
 * @param {object} wrapper The mounted wrapper.
 * @return {string[]} The items.
 */
function order(wrapper) {
	return wrapper.findAll('.menu > *').map((node) => (node.classes('sep') ? '---' : node.text()))
}

describe('CnWidgetWrapper menuActions', () => {
	it('draws the widget\'s own actions first, then a separator, then Refresh', async () => {
		const run = jest.fn()
		const wrapper = mountWrapper([{ key: '0-Nieuwe taak', label: 'Nieuwe taak', icon: 'Plus', run }])
		expect(order(wrapper).slice(0, 3)).toEqual(['Nieuwe taak', '---', 'Refresh'])
		await wrapper.findAll('button.item').find((b) => b.text() === 'Nieuwe taak').trigger('click')
		expect(run).toHaveBeenCalledTimes(1)
	})

	it('draws no first group and no separator without menu actions', () => {
		expect(order(mountWrapper([]))[0]).toBe('Refresh')
	})
})

describe('CnWidgetWrapper actions slot (widget-chrome REQ-WCH-004)', () => {
	it('draws the actions slot left of the ⋯ menu', () => {
		const w = mount(CnWidgetWrapper, {
			props: { title: 'Gegevens', widgetId: 'data', showRefresh: true },
			slots: { actions: '<button class="save">Opslaan</button>' },
			global: { stubs, mocks: { $route: { name: 'Dashboard' } }, provide: { cnAppId: 'launchpad', cnFeatureRequestRepo: 'ConductionNL/launchpad' } },
		})
		const save = w.find('.save').element
		const menu = w.find('.menu').element
		expect(save.compareDocumentPosition(menu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
	})
})
