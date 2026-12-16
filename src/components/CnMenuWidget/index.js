/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnMenuWidget — self-registers the `menu` dashboard widget type into the
 * shared dashboardWidgetRegistry at module load.
 */

import { lazyComponent } from '../../utils/lazyComponent.js'
import { registerDashboardWidget } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

const LazyCnMenuWidgetForm = lazyComponent(() => import('../CnMenuWidgetForm/CnMenuWidgetForm.vue'), 'CnMenuWidgetForm')
const LazyCnMenuWidget = lazyComponent(() => import('./CnMenuWidget.vue'), 'CnMenuWidget')

registerDashboardWidget('menu', {
	placeholder: 'rows',
	renderer: LazyCnMenuWidget,
	form: LazyCnMenuWidgetForm,
	// REQ-MENU-001 (launchpad menu-widget): a titled tree with its headings open
	// and the active item on a background, as the LpMenuWidget board draws it.
	defaultContent: {
		title: 'Menu',
		items: [],
		style: 'tree',
		showIcons: true,
		expandedByDefault: true,
		activeItemHighlight: 'background',
	},
	// What the picker's miniature draws with `preview` set (shared-widget-gallery REQ-SWG-014).
	sampleContent: { title: 'Menu', items: [{ id: 'm1', label: 'Overview', icon: 'Home' }, { id: 'm2', label: 'Cases', icon: 'Folder' }, { id: 'm3', label: 'Reports', icon: 'ChartBar' }], style: 'tree', showIcons: true, expandedByDefault: true, activeItemHighlight: 'background' },
	displayName: 'Menu',
	translatable: ['title', 'items[].label', 'items[].children[].label', 'items[].children[].children[].label'],
	icon: 'ViewDashboard',
	// The form draws the Opmaak part of LpMenuWidgetInstellen itself (style,
	// mark, icons, open headings) and its title under Content; the board has
	// no colour or icon, so the dialog adds no Appearance section.
	ownsTitle: true,
	ownsBackground: true,
	ownsIcon: true,
})

export { default as CnMenuWidget } from './CnMenuWidget.vue'
export { default } from './CnMenuWidget.vue'
