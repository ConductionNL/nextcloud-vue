/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnContainerWidget — self-registers the `container` dashboard widget type into
 * the shared dashboardWidgetRegistry at module load.
 */

import { lazyComponent } from '../../utils/lazyComponent.js'
import { registerDashboardWidget } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

const LazyCnContainerWidgetForm = lazyComponent(() => import('../CnContainerWidgetForm/CnContainerWidgetForm.vue'), 'CnContainerWidgetForm')
const LazyCnContainerWidget = lazyComponent(() => import('./CnContainerWidget.vue'), 'CnContainerWidget')

registerDashboardWidget('container', {
	placeholder: 'block',
	renderer: LazyCnContainerWidget,
	form: LazyCnContainerWidgetForm,
	defaultContent: {
		placements: [],
		backgroundColor: 'transparent',
		padding: 'medium',
		title: '',
	},
	// The gallery miniature (shared-widget-gallery REQ-SWG-014): a titled group holding one label.
	sampleContent: {
		title: 'This week',
		padding: 'medium',
		backgroundColor: 'transparent',
		placements: [
			{ id: 'sample-label', type: 'label', gridX: 0, gridY: 0, gridWidth: 4, gridHeight: 1, content: { text: 'Team meeting on Monday', fontSize: '14px', fontWeight: 'normal', textAlign: 'left' } },
		],
	},
	displayName: 'Container',
	translatable: ['title'],
	icon: 'ViewDashboard',
})

export { default as CnContainerWidget } from './CnContainerWidget.vue'
export { default } from './CnContainerWidget.vue'
