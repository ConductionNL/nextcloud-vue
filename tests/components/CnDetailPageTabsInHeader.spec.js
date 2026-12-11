/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `tabsInHeader`: the body's `tabs` widget hands its strip to the detail
 * page, which draws it at the foot of the header card (kvk/DqCompany); the
 * widget keeps its panels and hides its own strip.
 *
 * @spec openspec/changes/detail-tabs-in-header/specs/detail-page/spec.md#requirement-a-detail-page-can-draw-its-tab-strip-in-the-header
 */
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnDetailPage from '../../src/components/CnDetailPage/CnDetailPage.vue'
import CnTabsWidget from '../../src/components/CnTabsWidget/CnTabsWidget.vue'
import { validateManifestV2 } from '../../src/utils/validateManifest.js'

const COMPANY = {
	tradeName: 'Groenwerk Van Dijk B.V.',
	establishments: [{ identifier: '990000733101' }],
	officers: [{ name: 'A' }, { name: 'B' }],
}

const WIDGETS = [
	{ id: 'org-key-facts', type: 'facts', title: 'Kerngegevens' },
	{ id: 'org-establishments', type: 'field-list', title: 'Vestigingen' },
	{ id: 'org-officers', type: 'field-list', title: 'Functionarissen' },
]

const TABS = {
	ariaLabel: 'Onderdelen',
	tabs: [
		{ label: 'Overzicht', widgetId: 'org-key-facts' },
		{ widgetId: 'org-establishments', label: 'Vestigingen', countField: 'establishments' },
		{ widgetId: 'org-officers', label: 'Functionarissen', countField: 'officers' },
	],
}

function makeStore(object) {
	return {
		objects: { 'reg-kvkCompany': { 'id-1': object } },
		schemas: {},
		objectTypeRegistry: {},
		registerObjectType: jest.fn(),
		fetchObject: jest.fn(async () => null),
		fetchSchema: jest.fn(async () => null),
	}
}

const pageStubs = {
	NcBreadcrumbs: { template: '<nav><slot /></nav>' },
	NcBreadcrumb: { props: ['name'], template: '<span>{{ name }}</span>' },
	CnDashboardGrid: { template: '<div class="grid" />' },
	CnDetailWidgetHost: { template: '<div class="host" />' },
}

function mountPage(props = {}) {
	return mount(CnDetailPage, {
		props: {
			title: 'Onderneming',
			register: 'reg',
			schema: 'kvkCompany',
			objectId: 'id-1',
			objectStore: makeStore(COMPANY),
			...props,
		},
		global: { stubs: pageStubs, provide: { cnLook: 'board' } },
	})
}

/**
 * Mount the tabs widget under the page's own provided channels, as it would
 * sit in the page's body grid.
 *
 * @param {object} page The mounted page wrapper.
 * @param {object} [content] The widget's content.
 * @return {object} The widget wrapper.
 */
function mountWidgetUnder(page, content = TABS) {
	const provides = page.vm.$.provides
	return mount(CnTabsWidget, {
		props: {
			content,
			availableWidgets: WIDGETS,
			objectId: 'id-1',
			objectData: COMPANY,
			register: 'reg',
			schema: 'kvkCompany',
		},
		global: {
			provide: {
				cnLook: 'board',
				cnDetailHeaderTabs: provides.cnDetailHeaderTabs,
				cnDetailReportTab: provides.cnDetailReportTab,
			},
			stubs: {
				CnDetailWidgetHost: {
					props: ['widget'],
					template: '<div class="host">{{ widget.id }}</div>',
				},
			},
		},
	})
}

const headerTabs = (w) => w.findAll('[data-testid="cn-detail-page-header-tabs"] [role="tab"]')

describe('CnDetailPage tabsInHeader (kvk/DqCompany)', () => {
	it('draws the widget\'s tabs at the foot of the header, with their counts', async () => {
		const page = mountPage({ tabsInHeader: true })
		const widget = mountWidgetUnder(page)
		await nextTick()
		await nextTick()

		const header = page.find('[data-testid="cn-detail-page-header"]')
		expect(header.classes()).toContain('cn-detail-page__header--with-tabs')
		const strip = header.find('[data-testid="cn-detail-page-header-tabs"]')
		expect(strip.exists()).toBe(true)
		// The strip is the header's last row.
		expect(header.element.lastElementChild).toBe(strip.element)
		expect(strip.find('[role="tablist"]').attributes('aria-label')).toBe('Onderdelen')

		const tabs = headerTabs(page)
		expect(tabs.map((tab) => tab.text().replace(/\s+/g, ' '))).toEqual(['Overzicht', 'Vestigingen 1', 'Functionarissen 2'])
		expect(tabs[0].attributes('aria-selected')).toBe('true')
		expect(tabs[1].attributes('tabindex')).toBe('-1')

		// The widget hides its own strip and keeps its panel.
		expect(widget.classes()).toContain('cn-tabs-widget--strip-in-header')
		expect(widget.find('.host').text()).toBe('org-key-facts')
	})

	it('opens the tab clicked in the header in the widget', async () => {
		const page = mountPage({ tabsInHeader: true })
		const widget = mountWidgetUnder(page)
		await nextTick()

		await headerTabs(page)[2].trigger('click')
		await nextTick()
		await nextTick()

		expect(widget.vm.activeIndex).toBe(2)
		expect(headerTabs(page)[2].attributes('aria-selected')).toBe('true')
		expect(headerTabs(page)[0].attributes('aria-selected')).toBe('false')
		// The page's side column follows the open tab as before.
		expect(page.vm.activeBodyTab).toBe(widget.vm.activeTab.id)
	})

	it('moves with the arrow keys, Home and End', async () => {
		const page = mountPage({ tabsInHeader: true })
		const widget = mountWidgetUnder(page)
		await nextTick()

		const list = page.find('[data-testid="cn-detail-page-header-tabs"] [role="tablist"]')
		await list.trigger('keydown', { key: 'ArrowRight' })
		await nextTick()
		expect(widget.vm.activeIndex).toBe(1)
		await list.trigger('keydown', { key: 'End' })
		await nextTick()
		expect(widget.vm.activeIndex).toBe(2)
		await list.trigger('keydown', { key: 'ArrowRight' })
		await nextTick()
		expect(widget.vm.activeIndex).toBe(0)
		await list.trigger('keydown', { key: 'ArrowLeft' })
		await nextTick()
		expect(widget.vm.activeIndex).toBe(2)
		await list.trigger('keydown', { key: 'Home' })
		await nextTick()
		expect(widget.vm.activeIndex).toBe(0)
	})

	it('leaves the strip in the widget without tabsInHeader', async () => {
		const page = mountPage()
		const widget = mountWidgetUnder(page)
		await nextTick()

		expect(page.find('[data-testid="cn-detail-page-header-tabs"]').exists()).toBe(false)
		expect(page.find('[data-testid="cn-detail-page-header"]').classes()).not.toContain('cn-detail-page__header--with-tabs')
		expect(widget.classes()).not.toContain('cn-tabs-widget--strip-in-header')
		expect(widget.findAll('[role="tab"]').length).toBe(3)
	})

	it('keeps the first widget\'s strip; a second tabs widget keeps its own', async () => {
		const page = mountPage({ tabsInHeader: true })
		const first = mountWidgetUnder(page)
		const second = mountWidgetUnder(page)
		await nextTick()

		expect(first.classes()).toContain('cn-tabs-widget--strip-in-header')
		expect(second.classes()).not.toContain('cn-tabs-widget--strip-in-header')
		expect(headerTabs(page).length).toBe(3)
	})

	it('takes the strip back out of the header when the widget goes', async () => {
		const page = mountPage({ tabsInHeader: true })
		const widget = mountWidgetUnder(page)
		await nextTick()
		expect(headerTabs(page).length).toBe(3)

		widget.unmount()
		await nextTick()
		expect(page.find('[data-testid="cn-detail-page-header-tabs"]').exists()).toBe(false)
	})

	it('the manifest accepts tabsInHeader on a detail page', () => {
		const manifest = {
			$schema: 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json',
			version: '1.0.0',
			menu: [],
			pages: [{ id: 'OrganisationDetail', route: '/o/:id', type: 'detail', title: 'O', config: { register: 'r', schema: 's', tabsInHeader: true } }],
		}
		expect(validateManifestV2(manifest).errors).toEqual([])
		manifest.pages[0].config.tabsInHeader = 'yes'
		expect(validateManifestV2(manifest).valid).toBe(false)
	})
})

/**
 * @spec openspec/specs/detail-page/spec.md#requirement-the-header-strip-keeps-overflow-tabs-under-more
 */
describe('CnDetailPage tabsInHeader keeps overflow tabs under More (pipelinq/PqLead)', () => {
	const MORE_TABS = {
		ariaLabel: 'Onderdelen',
		moreLabel: 'Meer',
		tabs: [
			{ label: 'Overzicht', widgetId: 'org-key-facts' },
			{ widgetId: 'org-establishments', label: 'Vestigingen', countField: 'establishments' },
			{ widgetId: 'org-officers', label: 'Functionarissen', countField: 'officers', overflow: true },
		],
	}
	const moreEntries = (w) => w.findAll('[data-testid^="cn-detail-page-header-more-tab-"]')

	it('draws the overflow tab under More at the strip\'s end, not as a tab', async () => {
		const page = mountPage({ tabsInHeader: true })
		mountWidgetUnder(page, MORE_TABS)
		await nextTick()
		await nextTick()

		expect(headerTabs(page).map((tab) => tab.text().replace(/\s+/g, ' '))).toEqual(['Overzicht', 'Vestigingen 1'])
		const more = page.find('[data-testid="cn-detail-page-header-tabs-more"]')
		expect(more.exists()).toBe(true)
		expect(more.attributes('aria-label')).toBe('Meer')
		// More sits in the strip, after the tablist.
		expect(page.find('[data-testid="cn-detail-page-header-tabs"]').element.lastElementChild).toBe(more.element)
		expect(moreEntries(page).map((entry) => entry.text())).toEqual(['Functionarissen (2)'])
	})

	it('opens a More entry in the widget, which then shows it in the strip', async () => {
		const page = mountPage({ tabsInHeader: true })
		const widget = mountWidgetUnder(page, MORE_TABS)
		await nextTick()

		const entry = moreEntries(page)[0]
		await (entry.find('button').exists() ? entry.find('button') : entry).trigger('click')
		await nextTick()
		await nextTick()

		expect(widget.vm.activeIndex).toBe(2)
		const tabs = headerTabs(page)
		expect(tabs.map((tab) => tab.text().replace(/\s+/g, ' '))).toEqual(['Overzicht', 'Vestigingen 1', 'Functionarissen 2'])
		expect(tabs[2].attributes('aria-selected')).toBe('true')
		expect(page.find('[data-testid="cn-detail-page-header-tabs-more"]').exists()).toBe(false)
	})

	it('skips the tabs under More with the arrow keys', async () => {
		const page = mountPage({ tabsInHeader: true })
		const widget = mountWidgetUnder(page, MORE_TABS)
		await nextTick()

		const list = page.find('[data-testid="cn-detail-page-header-tabs"] [role="tablist"]')
		await list.trigger('keydown', { key: 'End' })
		await nextTick()
		expect(widget.vm.activeIndex).toBe(1)
		await list.trigger('keydown', { key: 'ArrowRight' })
		await nextTick()
		expect(widget.vm.activeIndex).toBe(0)
	})

	it('draws no More without overflow tabs', async () => {
		const page = mountPage({ tabsInHeader: true })
		mountWidgetUnder(page)
		await nextTick()
		expect(page.find('[data-testid="cn-detail-page-header-tabs-more"]').exists()).toBe(false)
		expect(headerTabs(page).length).toBe(3)
	})
})
