/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnImageWidget — self-registers the `image` dashboard widget type into the
 * shared dashboardWidgetRegistry at module load.
 */

import { lazyComponent } from '../../utils/lazyComponent.js'
import { registerDashboardWidget } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

const LazyCnImageWidgetForm = lazyComponent(() => import('../CnImageWidgetForm/CnImageWidgetForm.vue'), 'CnImageWidgetForm')
const LazyCnImageWidget = lazyComponent(() => import('./CnImageWidget.vue'), 'CnImageWidget')

registerDashboardWidget('image', {
	placeholder: 'block',
	renderer: LazyCnImageWidget,
	form: LazyCnImageWidgetForm,
	defaultContent: {
		url: '',
		alt: '',
		link: '',
		fit: 'cover',
	},
	// What the picker's miniature draws with `preview` set (shared-widget-gallery REQ-SWG-014).
	sampleContent: { url: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 4 3%22%3E%3Crect width=%224%22 height=%223%22 fill=%22%23b8c8d8%22/%3E%3C/svg%3E', alt: 'A picture', link: '', fit: 'cover' },
	displayName: 'Image',
	translatable: ['alt'],
	icon: 'Camera',
})

export { default as CnImageWidget } from './CnImageWidget.vue'
export { default } from './CnImageWidget.vue'
