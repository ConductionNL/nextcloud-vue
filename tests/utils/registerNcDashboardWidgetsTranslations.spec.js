/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A Dashboard widget registers the library's own words before it mounts: the
 * Dashboard page loads no app entry that does, so dossiq's Task reminders read
 * "View all" and "2 days overdue" to a Dutch reader on most page loads.
 *
 * @spec openspec/specs/nc-dashboard-widgets/spec.md#requirement-dashboard-widgets-are-configuration
 */
import { register } from '@nextcloud/l10n'
import { registerNcDashboardWidgets } from '../../src/utils/registerNcDashboardWidgets.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(() => Promise.resolve({ data: { results: [] } })), defaults: { headers: { common: {} } }, interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } } } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (p) => `/index.php${p}`, generateOcsUrl: (p) => p }))
jest.mock('@nextcloud/l10n', () => ({
	__esModule: true,
	register: jest.fn(),
	getLanguage: () => 'nl',
	getLocale: () => 'nl',
	translate: (app, key) => key,
	translatePlural: (app, s, p, n) => (n === 1 ? s : p),
	t: (app, key) => key,
	n: (app, s, p, n) => (n === 1 ? s : p),
	isRTL: () => false,
}))

describe('registerNcDashboardWidgets translations', () => {
	it('registers the library catalogue in the reader\'s language before a widget mounts', () => {
		const callbacks = {}
		const dashboard = {
			register: (id, cb) => {
				callbacks[id] = cb
			},
		}
		registerNcDashboardWidgets([{ id: 'dossiq_task_reminders_widget', component: { template: '<p />' } }], { appId: 'dossiq', dashboard })
		expect(register).not.toHaveBeenCalled()

		callbacks.dossiq_task_reminders_widget(document.createElement('div'), { widget: { title: 'Taakherinneringen' } })

		expect(register).toHaveBeenCalledWith('nextcloud-vue', expect.objectContaining({ 'View all': expect.any(String) }))
		const [, catalogue] = register.mock.calls[0]
		expect(catalogue['View all']).not.toBe('View all')
	})
})
