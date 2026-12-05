/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnNcWidgetWidget — self-registers the `nc-widget` dashboard widget type into
 * the shared dashboardWidgetRegistry at module load.
 *
 * Its form is `CnNcDashboardWidgetForm` (widget picker + display mode), so the
 * type is offered by `CnAddWidgetModal`'s picker like every other catalog type.
 */

import { lazyComponent } from '../../utils/lazyComponent.js'
import { registerDashboardWidget } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

const LazyCnNcWidgetWidget = lazyComponent(() => import('./CnNcWidgetWidget.vue'), 'CnNcWidgetWidget')
const LazyCnNcDashboardWidgetForm = lazyComponent(() => import('../CnNcDashboardWidgetForm/CnNcDashboardWidgetForm.vue'), 'CnNcDashboardWidgetForm')

registerDashboardWidget('nc-widget', {
	placeholder: 'rows',
	renderer: LazyCnNcWidgetWidget,
	form: LazyCnNcDashboardWidgetForm,
	defaultContent: {
		widgetId: '',
		displayMode: 'vertical',
	},
	displayName: 'Nextcloud widget',
	translatable: ['title', 'headerLink.label'],
	icon: 'ViewDashboard',
})

export { default as CnNcWidgetWidget } from './CnNcWidgetWidget.vue'
export { default } from './CnNcWidgetWidget.vue'
