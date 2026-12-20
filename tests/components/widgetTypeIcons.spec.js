/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Every built-in widget type's registry icon resolves, so the Add widget
 * gallery never draws a question mark on a kit widget's card.
 */

import { mount } from '@vue/test-utils'
import { resolveIcon } from '../../src/components/CnIcon/CnIcon.vue'
import CnWidgetIcon from '../../src/components/CnWidgetGrid/CnWidgetIcon.vue'
import { dashboardWidgetRegistry } from '../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js'
import { registerBuiltinDashboardWidgets } from '../../src/components/CnWidgetGrid/registerDashboardWidgets.js'
import { hasRegistryIcon } from '../../src/components/CnWidgetGrid/widgetIcons.js'
import { WIDGET_TYPE_ICONS } from '../../src/components/CnWidgetGrid/widgetTypeIcons.js'

describe('widget type icons', () => {
	beforeAll(() => {
		try {
			registerBuiltinDashboardWidgets()
		} catch {
			// Already registered by the import.
		}
	})

	it('every built-in type names an icon that resolves', () => {
		const unresolved = Object.entries(dashboardWidgetRegistry)
			.map(([type, entry]) => [type, entry.icon])
			.filter(([, icon]) => typeof icon === 'string' && /^[A-Z][A-Za-z]+$/.test(icon))
			.filter(([, icon]) => !resolveIcon(icon) && !hasRegistryIcon(icon) && !Object.hasOwn(WIDGET_TYPE_ICONS, icon))
		expect(unresolved).toEqual([])
	})

	it('draws a type icon instead of the question mark', () => {
		const wrapper = mount(CnWidgetIcon, { props: { name: 'FormatTitle', size: 24 } })
		expect(wrapper.html()).toContain('format-title')
		expect(wrapper.html()).not.toContain('help-circle')
	})
})
