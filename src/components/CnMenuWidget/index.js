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
	displayName: 'Menu',
	translatable: ['title', 'items[].label', 'items[].children[].label', 'items[].children[].children[].label'],
	icon: 'ViewDashboard',
})

export { default as CnMenuWidget } from './CnMenuWidget.vue'
export { default } from './CnMenuWidget.vue'
