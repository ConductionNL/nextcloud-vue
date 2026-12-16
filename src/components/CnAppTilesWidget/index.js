/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnAppTilesWidget — self-registers the `app-tiles` widget type (the apps a
 * person can open, as tiles with a filter and a "Most used" row) into the
 * shared dashboardWidgetRegistry at module load.
 */

import { lazyComponent } from '../../utils/lazyComponent.js'
import { registerDashboardWidget } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

const LazyCnAppTilesWidgetForm = lazyComponent(() => import('../CnAppTilesWidgetForm/CnAppTilesWidgetForm.vue'), 'CnAppTilesWidgetForm')
const LazyCnAppTilesWidget = lazyComponent(() => import('./CnAppTilesWidget.vue'), 'CnAppTilesWidget')

registerDashboardWidget('app-tiles', {
	placeholder: 'tiles',
	renderer: LazyCnAppTilesWidget,
	form: LazyCnAppTilesWidgetForm,
	defaultContent: {
		title: 'Apps',
		pinned: [],
		exclude: [],
		showFilter: true,
		showMostUsed: true,
		mostUsedLimit: 4,
	},
	displayName: 'App tiles',
	icon: 'ViewGridOutline',
	// Handed-in apps: a miniature reads no navigation, and "Most used" stays off.
	sampleContent: { title: 'Apps', apps: [{ id: 'files', label: 'Files', href: '#', icon: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22%3E%3Crect x=%222%22 y=%222%22 width=%2212%22 height=%2212%22 rx=%223%22 fill=%22%230082c9%22/%3E%3C/svg%3E' }, { id: 'mail', label: 'Mail', href: '#', icon: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22%3E%3Crect x=%222%22 y=%222%22 width=%2212%22 height=%2212%22 rx=%223%22 fill=%22%23e9a03b%22/%3E%3C/svg%3E' }, { id: 'calendar', label: 'Calendar', href: '#', icon: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22%3E%3Crect x=%222%22 y=%222%22 width=%2212%22 height=%2212%22 rx=%223%22 fill=%22%2346ba61%22/%3E%3C/svg%3E' }, { id: 'deck', label: 'Deck', href: '#', icon: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22%3E%3Crect x=%222%22 y=%222%22 width=%2212%22 height=%2212%22 rx=%223%22 fill=%22%238a5fc4%22/%3E%3C/svg%3E' }], pinned: [], exclude: [], showFilter: false, showMostUsed: false, mostUsedLimit: 4 },
	surfaces: ['app-dashboard'],
})

export { default as CnAppTilesWidget } from './CnAppTilesWidget.vue'
export { default } from './CnAppTilesWidget.vue'
