/**
 * Tests for CnWidgetStyleEditorModal (cn-widget-library, Wave 4 — chrome).
 *
 * Covers the pure-editor contract: the draft re-seeds from the passed widget on
 * open, Reset never touches the live widget, and Save mutates the *passed*
 * widget's `styleConfig` in place (not a copy of the defaults) and emits it.
 * Cancel / Esc discard the draft without mutating. NcModal / NcButton / NcSelect
 * / NcColorPicker / NcTextField / NcCheckboxRadioSwitch are stubbed via
 * tests/__mocks__/nextcloud-vue.js.
 */

import { mount } from '@vue/test-utils'
// The emitted payload is the reactive prop proxy in Vue 3; `toRaw` keeps the
// assertion's point — the SAME widget object is emitted, not a copy.
import { toRaw } from 'vue'
import CnWidgetStyleEditorModal from '../../src/dialogs/CnWidgetStyleEditorModal.vue'
import { registerDashboardWidget } from '../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js'

/**
 * Mount the modal over a fresh widget object.
 *
 * @param {object} widget the widget chrome to edit.
 * @param {object} [extraProps] extra props to pass.
 * @return {object} the wrapper.
 */
function mountModal(widget, extraProps = {}) {
	return mount(CnWidgetStyleEditorModal, {
		propsData: { show: true, widget, ...extraProps },
	})
}

describe('CnWidgetStyleEditorModal', () => {
	it('seeds the draft from the widget chrome + styleConfig', () => {
		const widget = {
			title: 'Sales',
			showTitle: false,
			customTitle: 'My title',
			styleConfig: { backgroundColor: '#ff0000', borderRadius: 4 },
		}
		const wrapper = mountModal(widget)
		expect(wrapper.vm.draft.showTitle).toBe(false)
		expect(wrapper.vm.draft.customTitle).toBe('My title')
		expect(wrapper.vm.draft.backgroundColor).toBe('#ff0000')
		expect(wrapper.vm.draft.borderRadius).toBe(4)
	})

	it('Save mutates the passed widget styleConfig in place, not a copy of base', () => {
		const widget = { title: 'Sales', styleConfig: { backgroundColor: '#000000' } }
		const styleConfigRef = widget.styleConfig
		const wrapper = mountModal(widget)
		wrapper.vm.draft.backgroundColor = '#123456'
		wrapper.vm.onSave()
		// Same object reference — Save wrote onto the live styleConfig, not a clone.
		expect(widget.styleConfig).toBe(styleConfigRef)
		expect(widget.styleConfig.backgroundColor).toBe('#123456')
	})

	it('Save writes chrome fields onto the widget and emits the same object', () => {
		const widget = { title: 'Sales', styleConfig: {} }
		const wrapper = mountModal(widget)
		wrapper.vm.draft.showTitle = true
		wrapper.vm.draft.customTitle = 'Overridden'
		wrapper.vm.onSave()
		expect(widget.showTitle).toBe(true)
		expect(widget.customTitle).toBe('Overridden')
		expect(wrapper.emitted('save')).toBeTruthy()
		expect(toRaw(wrapper.emitted('save')[0][0])).toBe(widget)
	})

	it('creates styleConfig when the widget has none', () => {
		const widget = { title: 'Sales' }
		const wrapper = mountModal(widget)
		wrapper.vm.draft.backgroundColor = '#abcdef'
		wrapper.vm.onSave()
		expect(widget.styleConfig).toBeTruthy()
		expect(widget.styleConfig.backgroundColor).toBe('#abcdef')
	})

	it('empty colour / title persist as null on Save', () => {
		const widget = { title: 'Sales', styleConfig: { backgroundColor: '#fff' }, customTitle: 'x' }
		const wrapper = mountModal(widget)
		wrapper.vm.draft.backgroundColor = ''
		wrapper.vm.draft.customTitle = ''
		wrapper.vm.onSave()
		expect(widget.styleConfig.backgroundColor).toBeNull()
		expect(widget.customTitle).toBeNull()
	})

	it('Reset clears the draft without touching the live widget', () => {
		const widget = { title: 'Sales', styleConfig: { backgroundColor: '#ff0000' }, customTitle: 'keep' }
		const wrapper = mountModal(widget)
		wrapper.vm.resetDraft()
		expect(wrapper.vm.draft.backgroundColor).toBe('')
		expect(wrapper.vm.draft.customTitle).toBe('')
		// Live widget is untouched until Save.
		expect(widget.styleConfig.backgroundColor).toBe('#ff0000')
		expect(widget.customTitle).toBe('keep')
	})

	it('exposes the built-in icon set to CnIconBrowser as a catalogue', () => {
		const widget = { title: 'Sales', styleConfig: {} }
		const wrapper = mountModal(widget)
		const option = wrapper.vm.iconOptions[3]
		const entry = wrapper.vm.builtinCatalogue[3]
		// The emitted value stays the MDI path string, so what the draft persists
		// is unchanged by the move off NcSelect.
		expect(entry).toMatchObject({ key: option.id, label: option.label, value: option.icon, path: option.icon })
	})

	it('maps the deprecated extraIconOptions into the browser url-icons', () => {
		const widget = { title: 'Sales', styleConfig: {} }
		const wrapper = mount(CnWidgetStyleEditorModal, {
			propsData: {
				show: true,
				widget,
				extraIconOptions: [{ id: 'rvo-bus', label: 'Bus', icon: 'data:image/svg+xml,<svg/>' }],
			},
		})
		expect(wrapper.vm.legacyExtraIcons).toEqual([
			{ id: 'rvo-bus', label: 'Bus', url: 'data:image/svg+xml,<svg/>' },
		])
	})

	it('re-seeds the draft when the modal re-opens', async () => {
		const widget = { title: 'Sales', styleConfig: { backgroundColor: '#111111' } }
		const wrapper = mount(CnWidgetStyleEditorModal, { propsData: { show: false, widget } })
		await wrapper.setProps({ show: true })
		expect(wrapper.vm.draft.backgroundColor).toBe('#111111')
	})

	it('Cancel emits close and never save or mutates the widget', () => {
		const widget = { title: 'Sales', styleConfig: { backgroundColor: '#ff0000' } }
		const wrapper = mountModal(widget)
		wrapper.vm.draft.backgroundColor = '#changed'
		wrapper.vm.onCancel()
		expect(wrapper.emitted('close')).toBeTruthy()
		expect(wrapper.emitted('save')).toBeFalsy()
		expect(widget.styleConfig.backgroundColor).toBe('#ff0000')
	})

	it('Esc emits close and never save', () => {
		const widget = { title: 'Sales', styleConfig: {} }
		const wrapper = mountModal(widget)
		wrapper.vm.onKeydown({ key: 'Escape' })
		expect(wrapper.emitted('close')).toBeTruthy()
		expect(wrapper.emitted('save')).toBeFalsy()
	})

	it('Delete emits delete with the widget', () => {
		const widget = { title: 'Sales', styleConfig: {} }
		const wrapper = mountModal(widget, { deletable: true })
		wrapper.vm.onDelete()
		expect(wrapper.emitted('delete')).toBeTruthy()
		expect(toRaw(wrapper.emitted('delete')[0][0])).toBe(widget)
	})

	it('hides the Delete button when not deletable', () => {
		const widget = { title: 'Sales', styleConfig: {} }
		const wrapper = mountModal(widget, { deletable: false })
		expect(wrapper.find('[data-testid="cn-widget-style-delete"]').exists()).toBe(false)
	})

	it('leaves out Show title and Custom title for a type that owns its title (launchpad#3488)', () => {
		registerDashboardWidget('test-owns-title', { renderer: { render: () => null }, displayName: 'Owns title', ownsTitle: true })
		registerDashboardWidget('test-plain-title', { renderer: { render: () => null }, displayName: 'Plain' })
		const owning = mountModal({ type: 'test-owns-title', title: 'X', styleConfig: {} })
		expect(owning.find('[data-testid="cn-widget-style-title-section"]').exists()).toBe(false)
		expect(owning.find('[data-testid="cn-widget-style-show-title"]').exists()).toBe(false)
		const plain = mountModal({ type: 'test-plain-title', title: 'X', styleConfig: {} })
		expect(plain.find('[data-testid="cn-widget-style-title-section"]').exists()).toBe(true)
		expect(plain.find('[data-testid="cn-widget-style-show-title"]').exists()).toBe(true)
	})
})
