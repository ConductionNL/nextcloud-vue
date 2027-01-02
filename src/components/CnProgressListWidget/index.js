/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnProgressListWidget — self-registers the `progress-list` widget type (one
 * progress bar per row of an endpoint array) into the shared
 * dashboardWidgetRegistry at module load.
 */

import { lazyComponent } from '../../utils/lazyComponent.js'
import { registerDashboardWidget } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

const LazyCnProgressListWidget = lazyComponent(() => import('./CnProgressListWidget.vue'), 'CnProgressListWidget')

registerDashboardWidget('progress-list', {
	placeholder: 'counter',
	renderer: LazyCnProgressListWidget,
	form: null,
	defaultContent: {
		countField: 'count',
		labelField: 'label',
	},
	displayName: 'Progress bars',
	icon: 'ChartBar',
	surfaces: ['detail-page', 'app-dashboard'],
})

export { default as CnProgressListWidget } from './CnProgressListWidget.vue'
export { default } from './CnProgressListWidget.vue'
