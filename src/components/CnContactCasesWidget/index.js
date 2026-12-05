/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnContactCasesWidget: self-registers the contacts leaf's two surfaces into
 * the shared dashboardWidgetRegistry at module load: `contact-search` (the
 * index surface, a name search whose results open a contact's cases panel) and
 * `contact-cases` (the detail surface, one contact's cases panel). Renderer
 * only: declared in the manifest.
 *
 * @spec openspec/changes/contacts-leaf-cases-panel/specs/integration-contacts/spec.md
 */

import { lazyComponent } from '../../utils/lazyComponent.js'
import { registerDashboardWidget } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

const LazyCnContactCasesWidget = lazyComponent(() => import('./CnContactCasesWidget.vue'), 'CnContactCasesWidget')

registerDashboardWidget('contact-search', {
	placeholder: 'rows',
	renderer: LazyCnContactCasesWidget,
	form: null,
	defaultContent: {},
	displayName: 'Contact search',
	icon: 'AccountSearch',
	surfaces: ['app-dashboard', 'detail-page'],
})

registerDashboardWidget('contact-cases', {
	placeholder: 'rows',
	renderer: LazyCnContactCasesWidget,
	form: null,
	defaultContent: {
		contactUidPath: 'contactUid',
	},
	displayName: 'Contact cases',
	icon: 'AccountBox',
	surfaces: ['detail-page'],
})

export { default as CnContactCasesWidget } from './CnContactCasesWidget.vue'
export { default } from './CnContactCasesWidget.vue'
