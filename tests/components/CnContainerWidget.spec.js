/**
 * Tests for the migrated `container` dashboard widget (cn-widget-library
 * Wave 1).
 *
 * Covers: renderer renders its config and recursively dispatches child
 * placements through the shared registry (rendering any handed depth, no cap),
 * the form edits the content shape and always validates, and the registry
 * entry is present after importing the renderer index.
 */

import { flushPromises, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnContainerWidget from '@/components/CnContainerWidget/CnContainerWidget.vue'
import CnContainerWidgetForm from '@/components/CnContainerWidgetForm/CnContainerWidgetForm.vue'

// Importing the video index self-registers the `video` type into the SAME
// (non-isolated) shared registry singleton that CnContainerChild consults, so
// the recursive-dispatch test can resolve a child renderer.
import '@/components/CnVideoWidget/index.js'

describe('CnContainerWidget renderer', () => {
	it('shows Add widget here as an empty state in edit mode only, and emits add-child', async () => {
		const viewing = mount(CnContainerWidget, { propsData: { content: { placements: [] } } })
		expect(viewing.find('[data-testid="cn-container-widget-empty"]').exists()).toBe(false)
		expect(viewing.find('[data-testid="cn-container-widget-add"]').exists()).toBe(false)

		const editing = mount(CnContainerWidget, { propsData: { content: { placements: [] }, editMode: true } })
		expect(editing.find('[data-testid="cn-container-widget-empty"]').exists()).toBe(true)
		await editing.find('[data-testid="cn-container-widget-add"]').trigger('click')
		expect(editing.emitted('add-child')).toHaveLength(1)
	})

	it('moves Add widget here into the header once the container holds widgets', () => {
		const wrapper = mount(CnContainerWidget, {
			propsData: { content: { title: 'Werk', placements: [{ id: 1, type: 'video', content: {} }] }, editMode: true },
		})
		expect(wrapper.find('[data-testid="cn-container-widget-empty"]').exists()).toBe(false)
		expect(wrapper.find('.cn-container-widget__head [data-testid="cn-container-widget-add"]').exists()).toBe(true)
	})

	it('never takes itself, or a widget holding its grid, into its inner grid (launchpad#3480)', async () => {
		const wrapper = mount(CnContainerWidget, {
			attachTo: document.body,
			propsData: { content: { placements: [] } },
		})
		await flushPromises()
		const accepts = wrapper.vm.gridInstance._opts.acceptWidgets
		expect(typeof accepts).toBe('function')
		const outerItem = wrapper.element.parentElement
		expect(accepts(outerItem)).toBe(false)
		expect(accepts(wrapper.element)).toBe(false)
		const other = document.createElement('div')
		expect(accepts(other)).toBe(true)
		wrapper.unmount()
	})

	it('renders the title and wrapper from config', async () => {
		const wrapper = mount(CnContainerWidget, {
			propsData: { content: { title: 'My Container', padding: 'large', placements: [] } },
		})
		await nextTick()
		expect(wrapper.find('.cn-container-widget__title').text()).toBe('My Container')
		expect(wrapper.vm.paddingPx).toBe('16px')
	})

	it('recursively dispatches child placements via the registry', async () => {
		// `video` is registered at module load (top-of-file import) into the
		// shared singleton CnContainerChild consults.
		const wrapper = mount(CnContainerWidget, {
			propsData: {
				content: {
					placements: [
						{ id: 1, type: 'video', content: { sourceType: 'youtube', videoUrl: 'https://www.youtube.com/embed/x' } },
					],
				},
			},
		})
		await flushPromises()
		await nextTick()
		expect(wrapper.findAll('.cn-container-widget__child').length).toBe(1)
		expect(wrapper.findComponent({ name: 'CnVideoWidget' }).exists()).toBe(true)
	})
})

describe('CnContainerWidgetForm', () => {
	it('emits the assembled container content shape', () => {
		const wrapper = mount(CnContainerWidgetForm)
		wrapper.vm.updateField('title', 'Box')
		const events = wrapper.emitted('update:content')
		const payload = events[events.length - 1][0]
		expect(payload).toMatchObject({
			title: 'Box',
			backgroundColor: 'transparent',
			padding: 'medium',
		})
		expect(Array.isArray(payload.placements)).toBe(true)
	})

	it('validate always passes (every field optional)', () => {
		const wrapper = mount(CnContainerWidgetForm)
		expect(wrapper.vm.validate()).toEqual([])
	})
})

describe('container registry registration', () => {
	it('registers the container type after importing the renderer index', () => {
		let mod
		jest.isolateModules(() => {
			require('@/components/CnContainerWidget/index.js')
			mod = require('@/components/CnWidgetGrid/dashboardWidgetRegistry.js')
		})
		const entry = mod.getWidgetTypeEntry('container')
		expect(entry).not.toBeNull()
		expect(entry.renderer).toBeTruthy()
		expect(entry.form).toBeTruthy()
		expect(entry.defaultContent).toMatchObject({
			placements: [],
			backgroundColor: 'transparent',
			padding: 'medium',
			title: '',
		})
		expect(mod.listWidgetTypes()).toContain('container')
	})
})
