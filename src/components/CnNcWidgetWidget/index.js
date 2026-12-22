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
	sampleContent: {
		widgetId: '',
		displayMode: 'vertical',
		sampleTitle: 'Recent activity',
		sampleItems: [
			{ id: 'sample-1', title: 'Jan de Vries shared Annual report 2026.pdf', subtitle: '2 hours ago' },
			{ id: 'sample-2', title: 'Fatima Bakker commented on Budget.ods', subtitle: 'Yesterday' },
			{ id: 'sample-3', title: 'You created Meeting notes.md', subtitle: 'Monday' },
		],
	},
})

export { default as CnNcWidgetWidget } from './CnNcWidgetWidget.vue'
export { default } from './CnNcWidgetWidget.vue'
