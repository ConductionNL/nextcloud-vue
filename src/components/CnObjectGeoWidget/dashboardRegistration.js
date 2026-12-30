/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Registers the `object-geo` widget type (CnObjectGeoWidget) into the shared
 * dashboardWidgetRegistry so it appears in the detail-page Add-widget picker
 * and its title / editable config is editable in-app via the cog
 * (CnObjectGeoWidgetForm). Like `data` and `related`, the geo widget is a
 * DETAIL-PAGE surface — it needs a loaded OpenRegister object (register /
 * schema / objectData) supplied by the page context — so it declares
 * `surfaces: ['detail-page']` and is excluded from the dashboard picker. This
 * side-effect module is kept separate from the component's `index.js` (the
 * public barrel export) so importing the component doesn't force registration.
 */

import { lazyComponent } from '../../utils/lazyComponent.js'
import { registerDashboardWidget } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

const LazyCnObjectGeoWidgetForm = lazyComponent(() => import('../CnObjectGeoWidgetForm/CnObjectGeoWidgetForm.vue'), 'CnObjectGeoWidgetForm')
const LazyCnObjectGeoWidget = lazyComponent(() => import('./CnObjectGeoWidget.vue'), 'CnObjectGeoWidget')

registerDashboardWidget('object-geo', {
	placeholder: 'block',
	renderer: LazyCnObjectGeoWidget,
	form: LazyCnObjectGeoWidgetForm,
	defaultContent: {
		title: '',
		editable: true,
		addressSearch: false,
		basemap: 'standard',
		allowBasemapSwitch: false,
		fitControl: true,
		locateControl: true,
		fullscreenControl: true,
		height: '360px',
		defaultZoom: 7,
	},
	displayName: 'Location / map',
	icon: 'MapMarker',
	sampleContent: { samplePins: [{ x: 0.5, y: 0.5 }] },
	surfaces: ['detail-page'],
	// The sub-form (CnObjectGeoWidgetForm) has its own Title field, so the
	// Add-widget modal hides its generic "Custom title" chrome control.
	ownsTitle: true,
})
