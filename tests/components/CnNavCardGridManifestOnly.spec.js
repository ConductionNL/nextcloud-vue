/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A dashboard page that places one full-grid `nav-card-grid` widget renders its
 * cards through the normal CnWidgetGrid resolution: the built-in registry, no
 * consumer registry entry (openspec/changes/archive/2026-12-05-cn-nav-card-grid 4.1).
 */

import { flushPromises, mount } from '@vue/test-utils'
import { h } from 'vue'
import CnWidgetGrid from '../../src/components/CnWidgetGrid/CnWidgetGrid.vue'
import { validateManifestV2 } from '../../src/utils/validateManifest.js'

const SCHEMA = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

const RouterLinkStub = {
	name: 'RouterLink',
	props: ['to'],
	render() {
		return h('a', { 'data-test': 'router-link' }, this.$slots.default?.())
	},
}

const page = {
	id: 'start',
	route: '/start',
	type: 'dashboard',
	title: 'Start',
	widgets: [{
		id: 'explore',
		widgetKey: 'nav-card-grid',
		slot: 'body',
		gridX: 0,
		gridY: 0,
		gridWidth: 12,
		gridHeight: 3,
		props: {
			title: 'Snel naar',
			entries: [
				{ id: 'applications', label: 'Applicaties', description: 'Alle applicaties', route: 'applications' },
				{ id: 'docs', label: 'Handleiding', href: 'https://example.org/docs' },
			],
		},
	}],
}

const manifest = { $schema: SCHEMA, version: '2.0.0', menu: [], pages: [page, { id: 'applications', route: '/applications', type: 'index', title: 'Applicaties', config: { register: 'r', schema: 'application' } }] }

describe('CnNavCardGrid — manifest only', () => {
	it('the page validates', () => {
		expect(validateManifestV2(manifest).errors).toEqual([])
	})

	it('renders every entry through CnWidgetGrid with no consumer registry', async () => {
		const wrapper = mount(CnWidgetGrid, {
			propsData: { slotName: 'body', widgets: page.widgets, registry: {} },
			global: {
				stubs: { 'router-link': RouterLinkStub, RouterLink: RouterLinkStub },
				provide: { cnManifest: manifest, cnMenuCounts: {} },
				mocks: { $router: { resolve: (to) => ({ href: '/#/' + to }), push: jest.fn() } },
			},
		})
		await flushPromises()
		const cards = wrapper.findAll('.cn-nav-card-grid__card')
		expect(cards).toHaveLength(2)
		expect(cards[0].text()).toContain('Applicaties')
		expect(cards[0].attributes('aria-disabled')).toBeUndefined()
		expect(cards[1].element.tagName).toBe('A')
		expect(cards[1].attributes('href')).toBe('https://example.org/docs')
	})
})
