/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnDataMatrixWidget — self-registers the `data-matrix` widget type (rows,
 * columns and cells from the manifest, edited in place and saved) into the
 * shared dashboardWidgetRegistry.
 */

import { lazyComponent } from '../../utils/lazyComponent.js'
import { registerDashboardWidget } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

const LazyCnDataMatrixWidget = lazyComponent(() => import('./CnDataMatrixWidget.vue'), 'CnDataMatrixWidget')

registerDashboardWidget('data-matrix', {
	placeholder: 'block',
	renderer: LazyCnDataMatrixWidget,
	form: null,
	defaultContent: {
		rows: [],
		columns: [],
		cellType: 'string',
	},
	displayName: 'Data matrix',
	icon: 'TableCheck',
	surfaces: ['detail-page', 'app-dashboard'],
})

export { default as CnDataMatrixWidget } from './CnDataMatrixWidget.vue'
export { default } from './CnDataMatrixWidget.vue'
