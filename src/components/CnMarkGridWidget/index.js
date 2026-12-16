/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnMarkGridWidget — self-registers the `mark-grid` widget type (days as a
 * week-by-weekday grid of squares, each with an optional mark, a legend under
 * it) into the shared dashboardWidgetRegistry at module load.
 */

import { lazyComponent } from '../../utils/lazyComponent.js'
import { registerDashboardWidget } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

const LazyCnMarkGridWidget = lazyComponent(() => import('./CnMarkGridWidget.vue'), 'CnMarkGridWidget')

registerDashboardWidget('mark-grid', {
	placeholder: 'counter',
	renderer: LazyCnMarkGridWidget,
	form: null,
	defaultContent: {},
	displayName: 'Marked days',
	icon: 'CalendarMonthOutline',
	surfaces: ['detail-page', 'app-dashboard'],
})

export { default as CnMarkGridWidget } from './CnMarkGridWidget.vue'
export { default } from './CnMarkGridWidget.vue'
