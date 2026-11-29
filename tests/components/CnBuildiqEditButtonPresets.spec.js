/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * "Add widget" under the buildiq button offers the dashboard page's ready-made
 * widgets and adds a picked one as the page declares it
 * (buildiq-adds-page-presets, REQ-BAPP-001).
 */

import CnBuildiqEditButton from '../../src/components/CnBuildiqEditButton/CnBuildiqEditButton.vue'

const { addWidgetPageConfig } = CnBuildiqEditButton.computed

describe('CnBuildiqEditButton ready-made widgets', () => {
	it('hands the dashboard page config to the add-widget dialog', () => {
		const config = { userWidgets: [{ id: 'a', kind: 'object-list' }] }
		expect(addWidgetPageConfig.call({ isDashboardPage: true, currentPage: { type: 'dashboard', config } })).toBe(config)
	})

	it('hands nothing for a page that is not a dashboard, or a dashboard without config', () => {
		expect(addWidgetPageConfig.call({ isDashboardPage: false, currentPage: { type: 'detail', config: { userWidgets: [] } } })).toBeNull()
		expect(addWidgetPageConfig.call({ isDashboardPage: true, currentPage: { type: 'dashboard' } })).toBeNull()
		expect(addWidgetPageConfig.call({ isDashboardPage: true, currentPage: { type: 'dashboard', config: [] } })).toBeNull()
	})

	it('adds a picked preset to the page with its title, icon and content', () => {
		const config = { widgets: [], layout: [] }
		const ctx = {
			showAddWidgetModal: true,
			workingManifest: { pages: [{ id: 'Dashboard', type: 'dashboard', config }] },
			effectivePageId: 'Dashboard',
			$emit: jest.fn(),
		}

		CnBuildiqEditButton.methods.onAddWidgetSubmit.call(ctx, {
			type: 'object-list',
			preset: 'cases-you-follow',
			content: { register: 'dossiq', schema: 'case', filter: { _watching: true } },
			chrome: { customTitle: 'Cases you follow', customIcon: 'EyeOutline', backgroundColor: '' },
		})

		expect(ctx.showAddWidgetModal).toBe(false)
		expect(config.widgets).toHaveLength(1)
		expect(config.widgets[0]).toMatchObject({
			type: 'object-list',
			title: 'Cases you follow',
			icon: 'EyeOutline',
			content: { register: 'dossiq', schema: 'case', filter: { _watching: true } },
		})
		expect(config.layout).toHaveLength(1)
		expect(config.layout[0].widgetId).toBe(config.widgets[0].id)
		expect(ctx.$emit).toHaveBeenCalledWith('widget-added', expect.objectContaining({ preset: 'cases-you-follow' }))
	})
})
