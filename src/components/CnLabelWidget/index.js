import { lazyComponent } from '../../utils/lazyComponent.js'
import { registerDashboardWidget } from '../CnWidgetGrid/dashboardWidgetRegistry.js'

const LazyCnLabelWidgetForm = lazyComponent(() => import('../CnLabelWidgetForm/CnLabelWidgetForm.vue'), 'CnLabelWidgetForm')
const LazyCnLabelWidget = lazyComponent(() => import('./CnLabelWidget.vue'), 'CnLabelWidget')

registerDashboardWidget('label', {
	placeholder: 'heading',
	renderer: LazyCnLabelWidget,
	form: LazyCnLabelWidgetForm,
	defaultContent: {
		text: '',
		fontSize: '16px',
		color: '',
		backgroundColor: '',
		fontWeight: 'bold',
		textAlign: 'center',
	},
	// What the picker's miniature draws with `preview` set (shared-widget-gallery REQ-SWG-014).
	sampleContent: { text: 'This week', fontSize: '16px', fontWeight: 'bold', textAlign: 'center' },
	displayName: 'Label',
	translatable: ['text'],
	icon: 'FormatTitle',
})

export { default as CnLabelWidget } from './CnLabelWidget.vue'
export { default } from './CnLabelWidget.vue'
