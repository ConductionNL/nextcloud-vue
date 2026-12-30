/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Registers the `object-flow-runs` widget type (CnObjectFlowRunsWidget) in the
 * shared dashboardWidgetRegistry. A detail-page surface: the object comes from
 * the page, so the Add-widget picker does not offer it. The file name keeps it
 * in the package's `sideEffects` allowlist, so a bundler keeps the registration.
 */

import { lazyComponent } from '../../utils/lazyComponent.js'
import { registerDashboardWidget } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

const LazyCnObjectFlowRunsWidget = lazyComponent(() => import('./CnObjectFlowRunsWidget.vue'), 'CnObjectFlowRunsWidget')

registerDashboardWidget('object-flow-runs', {
	placeholder: 'rows',
	renderer: LazyCnObjectFlowRunsWidget,
	form: null,
	defaultContent: {},
	displayName: 'Flow runs that changed this object',
	icon: 'PlayCircleOutline',
	surfaces: ['detail-page'],
})
