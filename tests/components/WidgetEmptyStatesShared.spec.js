/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Links, Quicklinks and Menu draw one empty state, CnWidgetEmptyState, with no
 * gear or emoji, and offer an Add action only in edit mode (nextcloud-vue#2816).
 */

import { mount } from '@vue/test-utils'
import CnLinksWidget from '../../src/components/CnLinksWidget/CnLinksWidget.vue'
import CnMenuWidget from '../../src/components/CnMenuWidget/CnMenuWidget.vue'
import CnQuicklinksWidget from '../../src/components/CnQuicklinksWidget/CnQuicklinksWidget.vue'
import CnWidgetEmptyState from '../../src/components/CnWidgetEmptyState/CnWidgetEmptyState.vue'

const CASES = [
	{ name: 'Links', component: CnLinksWidget, content: { sections: [] }, text: 'No links yet', action: 'cn-links-widget-empty-add', event: 'edit' },
	{ name: 'Quicklinks', component: CnQuicklinksWidget, content: { links: [] }, text: 'No quicklinks yet', action: 'cn-quicklinks-widget-empty-add', event: 'edit' },
	{ name: 'Menu', component: CnMenuWidget, content: { items: [] }, text: 'No menu items yet', action: 'cn-menu-widget-empty-add', event: 'edit-request' },
]

describe.each(CASES)('$name empty state', ({ component, content, text, action, event }) => {
	it('uses the shared empty state, compact, with no gear or emoji', () => {
		const wrapper = mount(component, { props: { content } })
		const state = wrapper.findComponent(CnWidgetEmptyState)
		expect(state.exists()).toBe(true)
		expect(state.props('compact')).toBe(true)
		expect(state.text()).toContain(text)
		expect(wrapper.text()).not.toMatch(/gear|⚙/)
	})

	it('offers no action in view mode', () => {
		const wrapper = mount(component, { props: { content, isAdmin: true, canEdit: false } })
		expect(wrapper.find(`[data-testid="${action}"]`).exists()).toBe(false)
	})

	it('offers one Add action in edit mode that asks the host to edit', async () => {
		const wrapper = mount(component, { props: { content, isAdmin: true, canEdit: true } })
		const button = wrapper.find(`[data-testid="${action}"]`)
		expect(button.exists()).toBe(true)
		await button.trigger('click')
		expect(wrapper.emitted(event)).toHaveLength(1)
	})
})
