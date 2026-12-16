/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * On a phone, header actions that `headerActionsViewport` keeps off the
 * header are items of the page's Actions menu (PqMobiel: one Actions
 * button), together with Arrange page; the auto-refresh button stays off
 * when the menu has Refresh.
 *
 * @spec openspec/specs/dashboard-header-actions-viewport/spec.md#requirement-off-viewport-header-actions-fold-into-the-actions-menu
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnDashboardPage from '@/components/CnDashboardPage/CnDashboardPage.vue'
import { validateManifest } from '@/utils/validateManifest.js'
jest.mock('gridstack', () => ({ GridStack: { init: jest.fn() } }), { virtual: true })
jest.mock('gridstack/dist/gridstack.min.css', () => ({}), { virtual: true })

const stubs = {
	CnDashboardGrid: { template: '<div />', props: ['layout', 'editable', 'columns', 'cellHeight', 'margin'] },
	CnWidgetWrapper: { template: '<div><slot /></div>' },
	CnBuildiqEditButton: { template: '<button class="buildiq-square" />' },
	CnActionsMenu: { template: '<div class="actions-menu"><slot name="action-items" /></div>' },
	NcActionButton: { template: '<button class="menu-item" @click="$emit(\'click\')"><slot /></button>' },
	NcActionLink: { template: '<a class="menu-link" :href="href"><slot /></a>', props: ['href', 'target'] },
	NcButton: { template: '<button v-bind="$attrs" @click="$emit(\'click\')"><slot /></button>' },
	NcEmptyContent: { template: '<div />' },
	NcLoadingIcon: { template: '<div />' },
}

const headerActions = [
	{ id: 'new-ticket', label: 'New ticket', type: 'emit', event: 'new-ticket', icon: 'TicketOutline' },
	{ id: 'download', label: 'Download', href: '/apps/pipelinq/api/worklist/items?format=csv' },
]

/**
 * @param {boolean} narrow Whether the window is phone-wide.
 * @param {object} props Extra page props.
 * @return {Promise<object>} The wrapper.
 */
async function mountAt(narrow, props = {}) {
	window.matchMedia = jest.fn(() => ({ matches: narrow, addEventListener: jest.fn(), removeEventListener: jest.fn() }))
	const wrapper = mount(CnDashboardPage, {
		propsData: {
			title: 'My work',
			widgets: [],
			layout: [],
			headerActions,
			headerActionsViewport: 'wide',
			layoutPanel: true,
			autoRefresh: { intervalSeconds: 300, button: true },
			showRefresh: true,
			...props,
		},
		stubs,
	})
	await flushPromises()
	return wrapper
}

const menuText = (wrapper) => wrapper.find('.actions-menu').text().replace(/\s+/g, ' ')
const headerButton = (wrapper, testid) => wrapper.find(`[data-testid="${testid}"]`).exists()

describe('CnDashboardPage: the phone header folds into the Actions menu', () => {
	it('lists the header actions and Arrange page in the Actions menu on a phone', async () => {
		const wrapper = await mountAt(true)
		expect(menuText(wrapper)).toContain('New ticket')
		expect(menuText(wrapper)).toContain('Arrange page')
		expect(wrapper.find('.actions-menu a.menu-link').attributes('href')).toBe('/apps/pipelinq/api/worklist/items?format=csv')
		expect(headerButton(wrapper, 'cn-dashboard-page-layout-panel-button')).toBe(false)
		expect(headerButton(wrapper, 'cn-dashboard-page-refresh')).toBe(false)
		expect(headerButton(wrapper, 'cn-dashboard-page-header-actions')).toBe(false)
	})

	it('runs the folded action as the button would', async () => {
		const wrapper = await mountAt(true)
		const item = wrapper.findAll('.actions-menu .menu-item').filter((b) => b.text().includes('New ticket')).at(0)
		await item.trigger('click')
		await flushPromises()
		const actionButtons = wrapper.findComponent({ name: 'CnActionButtons' })
		expect(actionButtons.exists()).toBe(true)
		expect(actionButtons.props('display')).toBe('menu')
	})

	it('opens the layout panel from the menu item', async () => {
		const wrapper = await mountAt(true)
		const item = wrapper.find('[data-testid="cn-dashboard-page-layout-panel-item"]')
		await item.trigger('click')
		expect(wrapper.vm.layoutPanelOpen).toBe(true)
	})

	it('keeps everything in the header on a wider window', async () => {
		const wrapper = await mountAt(false)
		expect(menuText(wrapper)).not.toContain('New ticket')
		expect(menuText(wrapper)).not.toContain('Arrange page')
		expect(headerButton(wrapper, 'cn-dashboard-page-layout-panel-button')).toBe(true)
		expect(headerButton(wrapper, 'cn-dashboard-page-refresh')).toBe(true)
		expect(headerButton(wrapper, 'cn-dashboard-page-header-actions')).toBe(true)
	})

	it('keeps the refresh button when the menu offers no Refresh', async () => {
		const wrapper = await mountAt(true, { showRefresh: false })
		expect(headerButton(wrapper, 'cn-dashboard-page-refresh')).toBe(true)
	})

	it('folds nothing when the page draws no Actions menu', async () => {
		const wrapper = await mountAt(true, { showActionsMenu: false })
		expect(wrapper.find('.actions-menu').exists()).toBe(false)
		expect(headerButton(wrapper, 'cn-dashboard-page-layout-panel-button')).toBe(true)
	})
})

describe('CnDashboardPage: placement "menu" and layoutPanelPlacement "menu" (board PqMyWork)', () => {
	const menuPlaced = [
		{ ...headerActions[0], placement: 'menu' },
		headerActions[1],
	]

	it('puts a placement "menu" action in the Actions menu on a wide window and keeps the rest in the header', async () => {
		const wrapper = await mountAt(false, { headerActions: menuPlaced, layoutPanelPlacement: 'menu' })
		expect(menuText(wrapper)).toContain('New ticket')
		expect(menuText(wrapper)).toContain('Arrange page')
		expect(headerButton(wrapper, 'cn-dashboard-page-layout-panel-button')).toBe(false)
		const header = wrapper.find('[data-testid="cn-dashboard-page-header-actions"]')
		expect(header.exists()).toBe(true)
		expect(header.text()).toContain('Download')
		expect(header.text()).not.toContain('New ticket')
	})

	it('keeps Arrange page in the header without layoutPanelPlacement', async () => {
		const wrapper = await mountAt(false, { headerActions: menuPlaced })
		expect(menuText(wrapper)).toContain('New ticket')
		expect(menuText(wrapper)).not.toContain('Arrange page')
		expect(headerButton(wrapper, 'cn-dashboard-page-layout-panel-button')).toBe(true)
	})

	it('folds everything on a phone, as before', async () => {
		const wrapper = await mountAt(true, { headerActions: menuPlaced, layoutPanelPlacement: 'menu' })
		expect(menuText(wrapper)).toContain('New ticket')
		expect(menuText(wrapper)).toContain('Arrange page')
		expect(wrapper.find('.actions-menu a.menu-link').attributes('href')).toBe('/apps/pipelinq/api/worklist/items?format=csv')
	})
})

describe('the manifest accepts placement "menu" and layoutPanelPlacement', () => {
	it('validates an open-modal and a link header action with placement "menu"', () => {
		const result = validateManifest({
			$schema: 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json',
			version: '1.0.0',
			dependencies: [],
			menu: [],
			pages: [{
				id: 'MyWork',
				route: '/my-work',
				type: 'dashboard',
				title: 'My work',
				config: {
					layoutPanel: true,
					layoutPanelPlacement: 'menu',
					widgets: [],
					layout: [],
					headerActions: [
						{ id: 'new-ticket', label: 'New ticket', type: 'open-modal', target: 'RequestCreateDialog', placement: 'menu' },
						{ id: 'download', label: 'Download', href: '/apps/x/export', placement: 'menu' },
					],
				},
			}],
		})
		expect(result.errors || []).toEqual([])
		expect(result.valid).toBe(true)
	})
})
