/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The widgets under a reports page's cards can carry their own header,
 * filters, date range and header actions (`widgetsSection`), as board
 * DqRapportages draws the KCC report with its team, channel and employee
 * filters and its Excel and PDF exports (reports-page-widgets-section).
 *
 * @spec openspec/changes/reports-page-widgets-section/specs/reports-page/spec.md#requirement-the-widgets-under-the-cards-can-carry-their-own-header-and-filters
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnReportsPage from '../../src/components/CnReportsPage/CnReportsPage.vue'
import { isAppInstalled } from '../../src/utils/appInstalled.js'

jest.mock('../../src/utils/appInstalled.js', () => ({ __esModule: true, isAppInstalled: jest.fn(() => true) }))

const CnDashboardPageStub = {
	name: 'CnDashboardPage',
	props: ['widgets', 'layout', 'showHeader', 'title', 'description', 'pageFilters', 'headerActions', 'dateRange', 'kpiRow', 'kpiColumns'],
	template: '<div class="dash-stub" />',
}

const CARDS = [{ id: 'KccVolume', label: 'KCC volume and SLA', href: '/index.php/apps/pipelinq/rapportage' }]
const WIDGETS = [{ id: 'kcc-sla', type: 'stat', title: 'SLA on time' }]
const SECTION = {
	title: 'KCC volume and SLA',
	description: 'For team leads: how customer contact is going and what capacity next week needs',
	pageFilters: [{ key: 'channel', label: 'Channel', options: [{ value: '', label: 'All channels' }] }],
	headerActions: [{ id: 'export-xlsx', type: 'api-call', label: 'Export: Excel', url: '/apps/pipelinq/api/rapportage/export', download: true }],
	dateRange: { enabled: true, default: 'thisWeek' },
	requiresApp: 'pipelinq',
}

function mountPage(props) {
	return mount(CnReportsPage, {
		props: { title: 'Reports', cards: CARDS, widgets: WIDGETS, ...props },
		global: {
			mocks: { $router: { push: jest.fn(), resolve: ({ name }) => ({ href: `/r/${name}` }) } },
			stubs: { CnDashboardPage: CnDashboardPageStub },
		},
	})
}

describe('CnReportsPage widgets section header', () => {
	beforeEach(() => isAppInstalled.mockReturnValue(true))

	it('hands the section title, filters, range and actions to the dashboard and shows its header', async () => {
		const wrapper = mountPage({ widgetsSection: SECTION })
		await flushPromises()
		const dash = wrapper.findComponent(CnDashboardPageStub)
		expect(dash.props('showHeader')).toBe(true)
		expect(dash.props('title')).toBe('KCC volume and SLA')
		expect(dash.props('description')).toBe(SECTION.description)
		expect(dash.props('pageFilters')).toEqual(SECTION.pageFilters)
		expect(dash.props('headerActions')).toEqual(SECTION.headerActions)
		expect(dash.props('dateRange')).toEqual(SECTION.dateRange)
	})

	it('reads the section from a whole page handed to it', async () => {
		const wrapper = mount(CnReportsPage, {
			props: { page: { id: 'Reports', title: 'Reports', config: { cards: CARDS, widgets: WIDGETS, widgetsSection: SECTION } } },
			global: { mocks: { $router: { push: jest.fn(), resolve: () => ({ href: '#' }) } }, stubs: { CnDashboardPage: CnDashboardPageStub } },
		})
		await flushPromises()
		expect(wrapper.findComponent(CnDashboardPageStub).props('title')).toBe('KCC volume and SLA')
	})

	it('hides the whole section when the app it requires is not installed', async () => {
		isAppInstalled.mockImplementation((app) => app !== 'pipelinq')
		const wrapper = mountPage({ widgetsSection: SECTION })
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-reports-widgets"]').exists()).toBe(false)
	})

	it('keeps the headerless grid without a section', async () => {
		const wrapper = mountPage({})
		await flushPromises()
		const dash = wrapper.findComponent(CnDashboardPageStub)
		expect(dash.props('showHeader')).toBe(false)
		expect(dash.props('pageFilters')).toBeUndefined()
	})
})
