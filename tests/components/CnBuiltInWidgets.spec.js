/**
 * Tests for the built-in widget components and their registry entries.
 *
 * Covers REQ-MVR-006 through REQ-MVR-010 (manifest-v2-renderer):
 * - object-table: resolves to CnWidgetObjectTable; props forwarded to CnDataTable
 * - form-renderer: resolves; props forwarded
 * - map-viewer: resolves; props forwarded
 * - card-grid: resolves; renders CnObjectCard per object
 */

import { flushPromises, mount, shallowMount } from '@vue/test-utils'
// We test the built-in registry directly
const { BUILT_IN_WIDGETS } = require('../../src/components/CnWidgetGrid/builtInWidgets.js')
import { loadLazyComponent } from '../../src/utils/lazyComponent.js'

describe('builtInWidgets registry', () => {
	it('registers object-table key', () => {
		expect(BUILT_IN_WIDGETS['object-table']).toBeDefined()
	})
	it('registers form-renderer key', () => {
		expect(BUILT_IN_WIDGETS['form-renderer']).toBeDefined()
	})
	it('registers map-viewer key', () => {
		expect(BUILT_IN_WIDGETS['map-viewer']).toBeDefined()
	})
	it('registers card-grid key', () => {
		expect(BUILT_IN_WIDGETS['card-grid']).toBeDefined()
	})

	it('object-table is CnWidgetObjectTable component', async () => {
		const CnWidgetObjectTable = require('../../src/components/CnWidgetObjectTable/CnWidgetObjectTable.vue').default
		expect(await loadLazyComponent(BUILT_IN_WIDGETS['object-table'])).toBe(CnWidgetObjectTable)
	})
	it('form-renderer is CnWidgetFormRenderer component', async () => {
		const CnWidgetFormRenderer = require('../../src/components/CnWidgetFormRenderer/CnWidgetFormRenderer.vue').default
		expect(await loadLazyComponent(BUILT_IN_WIDGETS['form-renderer'])).toBe(CnWidgetFormRenderer)
	})
	it('map-viewer is CnWidgetMapViewer component', async () => {
		const CnWidgetMapViewer = require('../../src/components/CnWidgetMapViewer/CnWidgetMapViewer.vue').default
		expect(await loadLazyComponent(BUILT_IN_WIDGETS['map-viewer'])).toBe(CnWidgetMapViewer)
	})
	it('card-grid is CnWidgetCardGrid component', async () => {
		const CnWidgetCardGrid = require('../../src/components/CnWidgetCardGrid/CnWidgetCardGrid.vue').default
		expect(await loadLazyComponent(BUILT_IN_WIDGETS['card-grid'])).toBe(CnWidgetCardGrid)
	})

	it('registers nav-card-grid key', () => {
		expect(BUILT_IN_WIDGETS['nav-card-grid']).toBeDefined()
	})

	it('nav-card-grid is CnNavCardGrid component', async () => {
		const CnNavCardGrid = require('../../src/components/CnNavCardGrid/CnNavCardGrid.vue').default
		expect(await loadLazyComponent(BUILT_IN_WIDGETS['nav-card-grid'])).toBe(CnNavCardGrid)
	})

	it('registers the Wave-1 keys: banner + audit-trail', async () => {
		const CnBannerWidget = require('../../src/components/CnBannerWidget/CnBannerWidget.vue').default
		const CnAuditTrailWidget = require('../../src/components/CnAuditTrailWidget/CnAuditTrailWidget.vue').default
		expect(await loadLazyComponent(BUILT_IN_WIDGETS.banner)).toBe(CnBannerWidget)
		expect(await loadLazyComponent(BUILT_IN_WIDGETS['audit-trail'])).toBe(CnAuditTrailWidget)
	})

	it('ports header / text / divider to the v2 grid (same content-only components as the dashboard catalog)', async () => {
		const CnHeaderWidget = require('../../src/components/CnHeaderWidget/CnHeaderWidget.vue').default
		const CnTextWidget = require('../../src/components/CnTextWidget/CnTextWidget.vue').default
		const CnDividerWidget = require('../../src/components/CnDividerWidget/CnDividerWidget.vue').default
		expect(await loadLazyComponent(BUILT_IN_WIDGETS.header)).toBe(CnHeaderWidget)
		expect(await loadLazyComponent(BUILT_IN_WIDGETS.text)).toBe(CnTextWidget)
		expect(await loadLazyComponent(BUILT_IN_WIDGETS.divider)).toBe(CnDividerWidget)
		// Identity with the dashboard registry renderers — one component, two surfaces.
		require('../../src/components/CnWidgetGrid/registerDashboardWidgets.js')
		const { getWidgetTypeEntry } = require('../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js')
		expect(await loadLazyComponent(getWidgetTypeEntry('header').renderer)).toBe(CnHeaderWidget)
		expect(await loadLazyComponent(getWidgetTypeEntry('text').renderer)).toBe(CnTextWidget)
		expect(await loadLazyComponent(getWidgetTypeEntry('divider').renderer)).toBe(CnDividerWidget)
	})

	it('a v2 widgets[] entry with widgetKey "header" renders CnHeaderWidget content-only', async () => {
		const CnWidgetGrid = require('../../src/components/CnWidgetGrid/CnWidgetGrid.vue').default
		const wrapper = shallowMount(CnWidgetGrid, {
			propsData: {
				slotName: 'body',
				widgets: [{
					widgetKey: 'header',
					slot: 'body',
					gridX: 0,
					gridY: 0,
					gridWidth: 12,
					gridHeight: 2,
					props: { content: { title: 'Welcome' } },
				}],
			},
			// Render the lazy registry wrapper so the stubbed header appears inside it.
			global: { stubs: { LazyCnHeaderWidget: false } },
		})
		await flushPromises()
		const header = wrapper.findComponent({ name: 'CnHeaderWidget' })
		expect(header.exists()).toBe(true)
		expect(header.props('content')).toEqual({ title: 'Welcome' })
		// Content-only: no CnWidgetWrapper chrome around it.
		expect(wrapper.findComponent({ name: 'CnWidgetWrapper' }).exists()).toBe(false)
	})
})

describe('CnWidgetObjectTable', () => {
	it('forwards register and schema props to CnDataTable', () => {
		const CnWidgetObjectTable = require('../../src/components/CnWidgetObjectTable/CnWidgetObjectTable.vue').default
		const wrapper = shallowMount(CnWidgetObjectTable, {
			propsData: { register: 'my-register', schema: 'my-schema', columns: ['id', 'name'] },
		})
		const dataTable = wrapper.findComponent({ name: 'CnDataTable' })
		expect(dataTable.exists()).toBe(true)
		expect(wrapper.props('register')).toBe('my-register')
		expect(wrapper.props('schema')).toBe('my-schema')
	})
})

describe('CnWidgetFormRenderer', () => {
	it('renders CnFormPage and forwards register/schema props', () => {
		const CnWidgetFormRenderer = require('../../src/components/CnWidgetFormRenderer/CnWidgetFormRenderer.vue').default
		const wrapper = shallowMount(CnWidgetFormRenderer, {
			propsData: { register: 'r1', schema: 's1' },
		})
		const formPage = wrapper.findComponent({ name: 'CnFormPage' })
		expect(formPage.exists()).toBe(true)
		expect(wrapper.props('register')).toBe('r1')
		expect(wrapper.props('schema')).toBe('s1')
	})

	// manifest-form-logic (REQ-MFL-12): `steps` must be declared + forwarded
	// so the form-renderer widget's embedded CnFormPage renders a wizard.
	it('declares and forwards the `steps` prop to the inner CnFormPage', () => {
		const CnWidgetFormRenderer = require('../../src/components/CnWidgetFormRenderer/CnWidgetFormRenderer.vue').default
		const fields = [{ key: 'a', type: 'string', label: 'A' }, { key: 'b', type: 'string', label: 'B' }]
		const steps = [
			{ id: 's1', title: 'One', fields: ['a'] },
			{ id: 's2', title: 'Two', fields: ['b'] },
		]
		const wrapper = shallowMount(CnWidgetFormRenderer, {
			propsData: { register: 'r1', schema: 's1', fields, steps },
		})
		const formPage = wrapper.findComponent({ name: 'CnFormPage' })
		expect(formPage.exists()).toBe(true)
		expect(formPage.props('steps')).toEqual(steps)
	})
})

describe('CnWidgetMapViewer', () => {
	it('renders CnMapWidget', () => {
		const CnWidgetMapViewer = require('../../src/components/CnWidgetMapViewer/CnWidgetMapViewer.vue').default
		const wrapper = shallowMount(CnWidgetMapViewer, {
			propsData: { center: [52.0, 5.0], zoom: 7 },
		})
		const mapWidget = wrapper.findComponent({ name: 'CnMapWidget' })
		expect(mapWidget.exists()).toBe(true)
	})
})

describe('CnWidgetCardGrid', () => {
	it('renders one CnObjectCard per object', () => {
		const CnWidgetCardGrid = require('../../src/components/CnWidgetCardGrid/CnWidgetCardGrid.vue').default
		const objects = [
			{ id: '1', title: 'Item 1' },
			{ id: '2', title: 'Item 2' },
			{ id: '3', title: 'Item 3' },
		]
		const wrapper = shallowMount(CnWidgetCardGrid, { propsData: { objects } })
		const cards = wrapper.findAllComponents({ name: 'CnObjectCard' })
		expect(cards.length).toBe(3)
	})

	it('renders nothing when objects is empty', () => {
		const CnWidgetCardGrid = require('../../src/components/CnWidgetCardGrid/CnWidgetCardGrid.vue').default
		const wrapper = shallowMount(CnWidgetCardGrid, { propsData: { objects: [] } })
		const cards = wrapper.findAllComponents({ name: 'CnObjectCard' })
		expect(cards.length).toBe(0)
	})
})

// openspec/changes/archive/2026-12-05-cn-nav-card-grid — "prove the manifest-only path end to
// end": a nav-card-grid widget declared PURELY in a v2 manifest renders
// through CnWidgetGrid's normal widgetKey resolution, with NO consumer
// `registry` prop and NO consuming app shipping any Vue file. If this test
// could not be written, the component would have failed its purpose (a
// documented capability that renders nowhere) — it passes, using ONLY
// library code (real CnWidgetGrid, real BUILT_IN_WIDGETS, real CnNavCardGrid).
describe('nav-card-grid — manifest-only render (no consumer registry, no consumer Vue file)', () => {
	it('a v2 widgets[] entry with widgetKey "nav-card-grid" renders CnNavCardGrid with its manifest entries', async () => {
		const CnWidgetGrid = require('../../src/components/CnWidgetGrid/CnWidgetGrid.vue').default
		const wrapper = mount(CnWidgetGrid, {
			propsData: {
				slotName: 'body',
				// No `registry` prop at all — this is the "no consumer Vue file"
				// claim: resolution comes purely from the library's own
				// BUILT_IN_WIDGETS registry.
				widgets: [{
					widgetKey: 'nav-card-grid',
					slot: 'body',
					gridX: 0,
					gridY: 0,
					gridWidth: 12,
					gridHeight: 6,
					props: {
						title: 'Progress',
						entries: [
							{ id: 'levels', label: 'Levels', href: 'https://example.org/levels' },
							{ id: 'responses', label: 'Responses', href: 'https://example.org/responses', count: 7 },
						],
					},
				}],
			},
		})
		await flushPromises()
		const navCardGrid = wrapper.findComponent({ name: 'CnNavCardGrid' })
		expect(navCardGrid.exists()).toBe(true)
		expect(navCardGrid.props('title')).toBe('Progress')
		expect(navCardGrid.props('entries')).toHaveLength(2)
		// Not just resolved as a component — actually rendered real DOM output.
		expect(wrapper.text()).toContain('Levels')
		expect(wrapper.text()).toContain('Responses')
		expect(wrapper.findAll('a.cn-nav-card-grid__card')).toHaveLength(2)
		// No CnUnknownWidget fallback — proves the key resolved, it wasn't
		// caught by the "unknown widgetKey" placeholder path.
		expect(wrapper.findComponent({ name: 'CnUnknownWidget' }).exists()).toBe(false)
	})
})
