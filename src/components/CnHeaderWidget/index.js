/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnHeaderWidget — self-registers the `header` dashboard widget type into the
 * shared dashboardWidgetRegistry at module load.
 */

import { lazyComponent } from '../../utils/lazyComponent.js'
import { registerDashboardWidget } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

const LazyCnHeaderWidgetForm = lazyComponent(() => import('../CnHeaderWidgetForm/CnHeaderWidgetForm.vue'), 'CnHeaderWidgetForm')
const LazyCnHeaderWidget = lazyComponent(() => import('./CnHeaderWidget.vue'), 'CnHeaderWidget')

registerDashboardWidget('header', {
	placeholder: 'heading',
	renderer: LazyCnHeaderWidget,
	form: LazyCnHeaderWidgetForm,
	defaultContent: {
		title: '',
		subtitle: '',
		backgroundImageUrl: '',
		backgroundImageFileId: null,
		backgroundColor: '',
		overlayColor: '',
		overlayOpacity: 0.4,
		textColor: '',
		textAlign: 'center',
		verticalAlign: 'middle',
		height: 'medium',
		cta: null,
	},
	// What the picker's miniature draws with `preview` set (shared-widget-gallery REQ-SWG-014).
	sampleContent: { title: 'Welcome back', subtitle: 'Your work at a glance', backgroundImageUrl: '', backgroundImageFileId: null, textAlign: 'center', verticalAlign: 'middle', height: 'medium', cta: null },
	displayName: 'Header Banner',
	// Its Content title is the banner's heading; no second chrome Title (launchpad#3488).
	ownsTitle: true,
	translatable: ['title', 'subtitle', 'cta.label', 'figures[].label', 'figures[].caption'],
	icon: 'ViewHeadline',
})

export { default as CnHeaderWidget } from './CnHeaderWidget.vue'
export { default } from './CnHeaderWidget.vue'
