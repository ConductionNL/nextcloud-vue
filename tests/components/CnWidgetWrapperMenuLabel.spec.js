/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The overflow menu trigger names the widget it acts on ("Actions for Mijn
 * taken"), so a screen reader user hears which of several menus this is.
 *
 * @spec openspec/changes/widget-chrome/specs/widget-chrome/spec.md#requirement-only-the-menu-sits-in-the-headers-right-corner-the-link-is-in-the-footer
 */
import { mount } from '@vue/test-utils'

jest.mock('@nextcloud/event-bus', () => ({ emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))

import CnWidgetWrapper from '../../src/components/CnWidgetWrapper/CnWidgetWrapper.vue'

const stubs = {
	CnActionsMenu: { name: 'CnActionsMenu', props: ['actionsMenuLabel', 'iconOnly'], template: '<div class="menu-stub" :data-label="actionsMenuLabel" :data-icon-only="String(iconOnly)" />' },
}

function label(propsData) {
	return mount(CnWidgetWrapper, {
		propsData: { showTitle: true, ...propsData },
		stubs,
		provide: { cnAppId: 'launchpad', cnTranslate: (key) => key },
	}).find('.menu-stub').attributes('data-label')
}

describe('CnWidgetWrapper — menu label', () => {
	it('names the widget by its title', () => {
		expect(label({ title: 'Mijn taken' })).toBe('Actions for Mijn taken')
	})

	it('reads Actions without a title', () => {
		expect(label({ title: '' })).toBe('Actions')
	})

	it('keeps a label the caller passes', () => {
		expect(label({ title: 'Mijn taken', actionsMenuLabel: 'Taakacties' })).toBe('Taakacties')
	})

	it('draws the trigger as its icon alone, so a narrow card keeps its title', () => {
		const w = mount(CnWidgetWrapper, {
			propsData: { showTitle: true, title: 'Outgoing calls per day' },
			stubs,
			provide: { cnAppId: 'launchpad', cnTranslate: (key) => key },
		})
		expect(w.find('.menu-stub').attributes('data-icon-only')).toBe('true')
	})
})
