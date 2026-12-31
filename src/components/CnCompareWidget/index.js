/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnCompareWidget — self-registers the `compare` widget type (two records or two
 * endpoint answers side by side, with what differs marked).
 */

import { lazyComponent } from '../../utils/lazyComponent.js'
import { registerDashboardWidget } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

const LazyCnCompareWidget = lazyComponent(() => import('./CnCompareWidget.vue'), 'CnCompareWidget')

registerDashboardWidget('compare', {
	placeholder: 'block',
	renderer: LazyCnCompareWidget,
	defaultContent: { fields: [], left: {}, right: {}, pick: false },
	displayName: 'Compare',
	icon: 'ViewColumnOutline',
})

export { default as CnCompareWidget } from './CnCompareWidget.vue'
export { default } from './CnCompareWidget.vue'
