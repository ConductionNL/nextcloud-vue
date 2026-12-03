/**
 * Tests for the migrated `links` dashboard widget (cn-widget-library Wave 1).
 *
 * Covers: renderer renders its config (empty-state, visible-section filtering,
 * column CSS var), the form edits the sections shape and validates URLs, and
 * the registry entry is present after importing the renderer index.
 */

import { mount } from '@vue/test-utils'
import CnLinksWidget from '@/components/CnLinksWidget/CnLinksWidget.vue'
import CnLinksWidgetForm from '@/components/CnLinksWidgetForm/CnLinksWidgetForm.vue'

describe('CnLinksWidget renderer', () => {
	it('shortens a link address without its scheme, www. and trailing slashes', () => {
		const { shortUrl } = CnLinksWidget.methods
		expect(shortUrl('https://www.example.nl/a///')).toBe('example.nl/a')
		expect(shortUrl('/' + '/'.repeat(50000) + 'x')).toBe('/' + '/'.repeat(50000) + 'x')
		expect(shortUrl(null)).toBe('')
	})

	it('renders the empty state with no sections', () => {
		const wrapper = mount(CnLinksWidget, { propsData: { content: { sections: [] } } })
		expect(wrapper.find('.cn-links-widget__empty').exists()).toBe(true)
	})

	it('renders configured sections and exposes the column count', () => {
		const wrapper = mount(CnLinksWidget, {
			propsData: {
				content: {
					columns: 4,
					sections: [
						{ title: 'Tools', links: [{ label: 'Files', url: '/apps/files', icon: 'Star' }] },
						{ title: 'Empty', links: [] },
					],
				},
			},
		})
		// Empty sections are filtered out at render time.
		expect(wrapper.findAll('.cn-links-widget__section').length).toBe(1)
		expect(wrapper.find('.cn-links-widget__section-title').text()).toBe('Tools')
		expect(wrapper.vm.columns).toBe(4)
	})

	it('takes up to eight columns, so eight tiles can stand in one row', () => {
		const cols = (columns) => mount(CnLinksWidget, { propsData: { content: { columns, sections: [] } } }).vm.columns
		expect(cols(8)).toBe(8)
		expect(cols(12)).toBe(8)
		expect(cols(0)).toBe(1)
		expect(cols(undefined)).toBe(3)
	})

	it('draws card-row links with the label over the description, else the short address', () => {
		const wrapper = mount(CnLinksWidget, {
			propsData: {
				content: {
					linkLayout: 'card-row',
					sections: [{ title: 'FAQ', links: [
						{ label: 'Paspoort', url: 'https://www.zuiddrecht.nl/paspoort/' },
						{ label: 'Melding', url: 'https://kennisbank.zuiddrecht.nl/melding', description: 'kennisbank.zuiddrecht.nl' },
					] }],
				},
			},
		})
		const links = wrapper.findAll('.cn-links-widget__link--card-row')
		expect(links.length).toBe(2)
		expect(links[0].find('.cn-links-widget__label').text()).toBe('Paspoort')
		expect(links[0].find('.cn-links-widget__description').text()).toBe('zuiddrecht.nl/paspoort')
		expect(links[1].find('.cn-links-widget__description').text()).toBe('kennisbank.zuiddrecht.nl')
	})
})

describe('CnLinksWidgetForm', () => {
	it('adds a section and emits the assembled shape', () => {
		const wrapper = mount(CnLinksWidgetForm)
		wrapper.vm.addSection()
		const events = wrapper.emitted('update:content')
		const payload = events[events.length - 1][0]
		expect(Array.isArray(payload.sections)).toBe(true)
		expect(payload.sections.length).toBe(1)
		expect(payload).toMatchObject({
			columns: 3,
			linkLayout: 'card',
			iconSize: 'medium',
			openInNewTab: true,
			showSectionTitles: true,
			showLinkDescriptions: true,
		})
	})

	it('validate rejects an empty link URL', () => {
		const wrapper = mount(CnLinksWidgetForm)
		wrapper.vm.addSection()
		wrapper.vm.addLink(0)
		expect(wrapper.vm.validate().length).toBeGreaterThan(0)
	})
})

describe('links registry registration', () => {
	it('registers the links type after importing the renderer index', () => {
		let mod
		jest.isolateModules(() => {
			require('@/components/CnLinksWidget/index.js')
			mod = require('@/components/CnWidgetGrid/dashboardWidgetRegistry.js')
		})
		const entry = mod.getWidgetTypeEntry('links')
		expect(entry).not.toBeNull()
		expect(entry.renderer).toBeTruthy()
		expect(entry.form).toBeTruthy()
		expect(entry.defaultContent).toMatchObject({
			sections: [],
			columns: 3,
			linkLayout: 'card',
			iconSize: 'medium',
			openInNewTab: true,
			showSectionTitles: true,
			showLinkDescriptions: true,
		})
		expect(mod.listWidgetTypes()).toContain('links')
	})
})
