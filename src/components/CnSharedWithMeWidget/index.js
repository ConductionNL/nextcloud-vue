/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnSharedWithMeWidget - self-registers the `shared-with-me` dashboard widget
 * type (the objects other people shared with the reader, read from
 * OpenRegister's grant list) into the shared dashboardWidgetRegistry at module
 * load. It needs no configuration, so a user may add it to their own dashboard.
 */

import { lazyComponent } from '../../utils/lazyComponent.js'
import { registerDashboardWidget } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

const LazyCnSharedWithMeWidgetForm = lazyComponent(() => import('../CnSharedWithMeWidgetForm/CnSharedWithMeWidgetForm.vue'), 'CnSharedWithMeWidgetForm')
const LazyCnSharedWithMeWidget = lazyComponent(() => import('./CnSharedWithMeWidget.vue'), 'CnSharedWithMeWidget')

registerDashboardWidget('shared-with-me', {
	placeholder: 'rows',
	renderer: LazyCnSharedWithMeWidget,
	form: LazyCnSharedWithMeWidgetForm,
	defaultContent: { limit: 5, emptyText: '', objectUrl: '' },
	// What a widget picker's miniature draws: no read.
	sampleContent: {
		limit: 3,
		sampleRows: [
			{ id: 'sample-1', name: 'Bouwvergunning Parkweg 12', register: { slug: 'cases' }, schema: { slug: 'case', title: 'Case' }, permissions: 3, updated: '2026-12-01T09:30:00+00:00' },
			{ id: 'sample-2', name: 'Subsidie buurtfeest', register: { slug: 'cases' }, schema: { slug: 'case', title: 'Case' }, permissions: 1, updated: '2026-11-28T14:10:00+00:00' },
			{ id: 'sample-3', name: 'Contract schoonmaak', register: { slug: 'contracts' }, schema: { slug: 'contract', title: 'Contract' }, permissions: 1, updated: '2026-11-20T08:00:00+00:00' },
		],
	},
	displayName: 'Shared with me',
	// ADR-077: the `share` concept's icon, registered in semanticIcons.js.
	icon: 'ShareVariantOutline',
	surfaces: ['user-dashboard', 'app-dashboard'],
	userAddable: true,
	translatable: ['emptyText'],
	// Soft hint at the sibling-app read; an app without OpenRegister gets the error line.
	requires: { graphql: ['openregister:shared-with-me'] },
})

export { default as CnSharedWithMeWidget } from './CnSharedWithMeWidget.vue'
export { default } from './CnSharedWithMeWidget.vue'
