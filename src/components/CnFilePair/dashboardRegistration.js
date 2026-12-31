/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Registers the `file-pair` widget type: two files of one record, one shown at
 * a time, with the findings of one of them.
 */
import { lazyComponent } from '../../utils/lazyComponent.js'
import { registerDashboardWidget } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

const LazyCnFilePair = lazyComponent(() => import('./CnFilePair.vue'), 'CnFilePair')

registerDashboardWidget('file-pair', {
	placeholder: 'rows',
	renderer: LazyCnFilePair,
	form: null,
	defaultContent: {
		load: { url: '' },
		files: [],
	},
	displayName: 'File pair',
	icon: 'FileCompare',
	surfaces: ['detail-page'],
})
