/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `iconOnly` draws the trigger without its label: the label becomes the
 * accessible name, and a trailing chevron gives way to the dots, so a tab
 * strip short of room gets the label's width back (CnTabsWidget).
 *
 * @spec openspec/specs/board-tabs-fit-the-width/spec.md#requirement-the-actions-menu-beside-a-full-strip-gives-up-its-label
 */
import { mount } from '@vue/test-utils'
import CnActionsMenu from '../../src/components/CnActionsMenu/CnActionsMenu.vue'

const NcActions = {
	name: 'NcActions',
	props: ['menuName', 'ariaLabel'],
	template: '<div :data-menu-name="menuName" :data-aria-label="ariaLabel"><slot name="icon" /><slot /></div>',
}

/**
 * Mount the menu with the given props.
 *
 * @param {object} props Extra props.
 * @return {object} The wrapper.
 */
function mountMenu(props = {}) {
	return mount(CnActionsMenu, {
		propsData: { widgetId: 'w1', title: 'Organisation', surface: 'detail:w1', variant: 'secondary', ...props },
		stubs: { NcActions, NcActionButton: true, NcActionLink: true, NcActionSeparator: true },
		mocks: { $route: { name: 'Dashboard' } },
		provide: { cnAppId: 'dossiq', cnFeatureRequestRepo: 'ConductionNL/dossiq' },
	})
}

describe('CnActionsMenu iconOnly', () => {
	it('names the trigger without drawing the label', () => {
		const actions = mountMenu({ iconOnly: true }).findComponent({ name: 'NcActions' })
		expect(actions.props('menuName')).toBeUndefined()
		expect(actions.props('ariaLabel')).toBe('Actions')
	})

	it('keeps the dots in place of a trailing chevron', () => {
		const w = mountMenu({ iconOnly: true, trailingChevron: true })
		expect(w.findComponent({ name: 'DotsHorizontalIcon' }).exists()).toBe(true)
		expect(w.findComponent({ name: 'ChevronDownIcon' }).exists()).toBe(false)
	})

	it('draws the label by default', () => {
		const actions = mountMenu().findComponent({ name: 'NcActions' })
		expect(actions.props('menuName')).toBe('Actions')
		expect(actions.props('ariaLabel')).toBeUndefined()
	})
})
