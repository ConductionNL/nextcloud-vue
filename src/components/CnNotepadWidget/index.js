/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnNotepadWidget — self-registers the `notepad` dashboard widget type into
 * the shared dashboardWidgetRegistry at module load.
 */

import { lazyComponent } from '../../utils/lazyComponent.js'
import { registerDashboardWidget } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

const LazyCnNotepadWidgetForm = lazyComponent(() => import('../CnNotepadWidgetForm/CnNotepadWidgetForm.vue'), 'CnNotepadWidgetForm')
const LazyCnNotepadWidget = lazyComponent(() => import('./CnNotepadWidget.vue'), 'CnNotepadWidget')

registerDashboardWidget('notepad', {
	placeholder: 'lines',
	renderer: LazyCnNotepadWidget,
	form: LazyCnNotepadWidgetForm,
	// The note is NOT in the placement: it is stored in the reader's preferences.
	defaultContent: { title: '', height: '' },
	// What a widget picker's miniature draws with `preview` set.
	sampleContent: { title: 'Notes', sampleText: '### Today\n\n- Call Anna about the permit\n- Plan the council meeting' },
	displayName: 'Notepad',
	translatable: ['title'],
	icon: 'NoteEditOutline',
	userAddable: true,
})

export { default as CnNotepadWidget } from './CnNotepadWidget.vue'
export { default } from './CnNotepadWidget.vue'
