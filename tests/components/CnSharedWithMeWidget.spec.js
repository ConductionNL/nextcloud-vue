/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The `shared-with-me` dashboard widget (openregister object-level-sharing D7,
 * tasks 6.3 to 6.5): it is in the widget catalogue with a registered semantic
 * icon, reads OpenRegister's grant list and draws each object with what it is,
 * when it changed and whether the reader may edit it; a row opens the object.
 */
const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({
	generateUrl: (url, params = {}) => `/index.php${url.replace(/{(\w+)}/g, (whole, key) => (key in params ? encodeURIComponent(params[key]) : whole))}`,
}))

const { flushPromises, mount } = require('@vue/test-utils')
const CnSharedWithMeWidget = require('../../src/components/CnSharedWithMeWidget/CnSharedWithMeWidget.vue').default
require('../../src/components/CnWidgetGrid/registerDashboardWidgets.js')
const { SEMANTIC_ICON_COMPONENTS } = require('../../src/components/CnIcon/semanticIcons.js')
const { getWidgetTypeEntry, listUserAddableWidgetTypes, listWidgetTypes } = require('../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js')
const { loadLazyComponent } = require('../../src/utils/lazyComponent.js')

const ROWS = [
	{ id: 'u-1', name: 'Bouwvergunning Parkweg 12', register: { id: 7, slug: 'cases', title: 'Cases' }, schema: { id: 9, slug: 'case', title: 'Case' }, permissions: 3, updated: '2026-12-01T09:30:00+00:00' },
	{ id: 'u-2', name: 'Subsidie buurtfeest', register: { id: 7, slug: 'cases', title: 'Cases' }, schema: { id: 9, slug: 'case', title: 'Case' }, permissions: 1, updated: '2026-11-28T14:10:00+00:00' },
]

/**
 * Mount the widget.
 *
 * @param {object} content The widget content.
 * @return {object} The wrapper.
 */
function mountWidget(content = {}) {
	return mount(CnSharedWithMeWidget, { props: { content } })
}

beforeEach(() => {
	mockGet.mockReset()
})

describe('shared-with-me widget', () => {
	it('is in the dashboard catalogue and resolves to this component', async () => {
		const entry = getWidgetTypeEntry('shared-with-me')
		expect(entry).toBeTruthy()
		expect(entry.displayName).toBe('Shared with me')
		expect(listWidgetTypes('app-dashboard')).toContain('shared-with-me')
		// It needs no configuration, so a user may add it to their own dashboard.
		expect(listUserAddableWidgetTypes('app-dashboard')).toContain('shared-with-me')
		expect(await loadLazyComponent(entry.renderer)).toBe(CnSharedWithMeWidget)
	})

	it('uses a registered semantic icon, so the tile never renders blank', () => {
		const entry = getWidgetTypeEntry('shared-with-me')
		expect(SEMANTIC_ICON_COMPONENTS[entry.icon]).toBeTruthy()
	})

	it('reads OpenRegister\'s grant list with the limit', async () => {
		mockGet.mockResolvedValue({ data: { results: ROWS, total: 2 } })
		mountWidget({ limit: 4 })
		await flushPromises()
		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/openregister/api/shared-with-me/objects', { params: { _limit: 4 } })
	})

	it('draws each object with its kind, its permission and a link to its page', async () => {
		mockGet.mockResolvedValue({ data: { results: ROWS, total: 2 } })
		const w = mountWidget()
		await flushPromises()
		const rows = w.findAll('[data-testid="cn-shared-with-me-row"]')
		expect(rows).toHaveLength(2)
		expect(rows[0].text()).toContain('Bouwvergunning Parkweg 12')
		expect(rows[0].text()).toContain('Case')
		expect(rows[0].find('[data-testid="cn-shared-with-me-permission"]').text()).toBe('Can edit')
		expect(rows[1].find('[data-testid="cn-shared-with-me-permission"]').text()).toBe('Can view')
		expect(rows[0].find('a').attributes('href')).toBe('/index.php/apps/openregister/objects/cases/case/u-1')
	})

	it('says how many more there are when the total is larger than the list', async () => {
		mockGet.mockResolvedValue({ data: { results: ROWS.slice(0, 1), total: 3 } })
		const w = mountWidget({ limit: 1 })
		await flushPromises()
		expect(w.find('[data-testid="cn-shared-with-me-more"]').text()).toBe('2 more objects')
	})

	it('shows one quiet line when nothing is shared, and another when the read fails', async () => {
		mockGet.mockResolvedValue({ data: { results: [], total: 0 } })
		const empty = mountWidget()
		await flushPromises()
		expect(empty.find('[data-testid="cn-shared-with-me-empty"]').text()).toBe('Nothing has been shared with you yet.')

		jest.spyOn(console, 'error').mockImplementation(() => {})
		mockGet.mockRejectedValue(new Error('500'))
		const failed = mountWidget()
		await flushPromises()
		expect(failed.find('[data-testid="cn-shared-with-me-error"]').exists()).toBe(true)
		console.error.mockRestore()
	})

	it('draws sample rows without reading, for a picker miniature', async () => {
		const w = mountWidget({ sampleRows: ROWS })
		await flushPromises()
		expect(mockGet).not.toHaveBeenCalled()
		expect(w.findAll('[data-testid="cn-shared-with-me-row"]')).toHaveLength(2)
	})
})
