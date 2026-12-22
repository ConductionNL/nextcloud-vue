/**
 * cn-widget-library Wave 2: the `nc-widget` catalog type carries its form, so
 * CnAddWidgetModal's picker offers it (a form-less type is left out).
 */
import { getWidgetTypeEntry, listWidgetTypes } from '../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js'
import { loadLazyComponent } from '../../src/utils/lazyComponent.js'

import '../../src/components/CnNcWidgetWidget/index.js'

describe('nc-widget registration', () => {
	it('registers a form, so the add-widget picker lists the type', () => {
		const entry = getWidgetTypeEntry('nc-widget')
		expect(entry).not.toBeNull()
		expect(entry.form).toBeTruthy()
		expect(listWidgetTypes()).toContain('nc-widget')
	})

	it('the form is CnNcDashboardWidgetForm', async () => {
		const component = await loadLazyComponent(getWidgetTypeEntry('nc-widget').form)
		expect(component.name).toBe('CnNcDashboardWidgetForm')
	})

	it('keeps the original defaultContent shape', () => {
		expect(getWidgetTypeEntry('nc-widget').defaultContent).toEqual({ widgetId: '', displayMode: 'vertical' })
	})
})
