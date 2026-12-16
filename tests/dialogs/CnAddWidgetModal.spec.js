/**
 * Tests for CnAddWidgetModal (cn-widget-library, Wave 0).
 *
 * Covers the type picker (shows registered form-bearing types), the validation
 * gate (disabled submit + first-error title), the preselect/edit lifecycle
 * (picker hidden, content pre-filled, relabelled), type-switch content reset,
 * and the non-destructive close (cancel/Esc never submit).
 *
 * NcModal / NcButton are stubbed via tests/__mocks__/nextcloud-vue.js. The
 * registry is loaded in an isolated module graph per test so the modal binds
 * to a fresh, test-seeded registry.
 */

import { flushPromises, mount } from '@vue/test-utils'
import { h } from 'vue'

/**
 * A factory for a fake sub-form component whose `validate()` / `assembledContent`
 * are configurable, so the modal's gate and assembly can be exercised.
 *
 * @param {object} opts options.
 * @param {string[]} [opts.errors] the array `validate()` returns.
 * @param {object} [opts.assembled] the `assembledContent` getter value.
 * @param {Function} [opts.commit] an async `commit()` implementation (omitted → no commit method).
 * @return {object} a Vue component definition.
 */
function fakeForm({ errors = [], assembled = null, commit = undefined } = {}) {
	const methods = {
		validate() {
			return errors
		},
	}
	if (commit !== undefined) {
		methods.commit = commit
	}
	return {
		name: 'FakeForm',
		props: {
			editingWidget: { default: null },
			value: { default: () => ({}) },
			fileUploadFn: { default: null },
		},
		render() {
			return h('div', { class: 'fake-form' })
		},
		methods,
		computed: {
			assembledContent() {
				return assembled === null ? undefined : assembled
			},
		},
	}
}

/**
 * Load CnAddWidgetModal with a fresh registry and seed it with the given
 * entries, returning the modal component plus the registry exports.
 *
 * @param {Record<string, object>} entries map of type → partial registry entry.
 * @return {{CnAddWidgetModal: object, registry: object}} the wired exports.
 */
function loadModal(entries = {}) {
	let CnAddWidgetModal
	let registry
	jest.isolateModules(() => {
		registry = require('../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js')
		CnAddWidgetModal = require('../../src/dialogs/CnAddWidgetModal.vue').default
	})
	for (const [type, entry] of Object.entries(entries)) {
		registry.registerDashboardWidget(type, {
			renderer: { name: 'R' },
			form: entry.form !== undefined ? entry.form : fakeForm(),
			defaultContent: entry.defaultContent || {},
			displayName: entry.displayName || type,
			icon: entry.icon || 'Star',
		})
	}
	return { CnAddWidgetModal, registry }
}

describe('CnAddWidgetModal', () => {
	it('create mode shows the picker listing only form-bearing types', () => {
		const { CnAddWidgetModal } = loadModal({
			label: { displayName: 'Label' },
			text: { displayName: 'Text' },
			'renderer-only': { form: null, displayName: 'RendererOnly' },
		})
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true } })
		const select = wrapper.find('[data-testid="widget-type-select"]')
		expect(select.exists()).toBe(true)
		const options = wrapper.findAll('option')
		const values = options.map((o) => o.attributes('value'))
		expect(values).toEqual(['label', 'text'])
		expect(values).not.toContain('renderer-only')
	})

	it('hides the chrome title controls when the active type owns its title', async () => {
		// Use the real (non-isolated) registry + modal so the modal's imported
		// getWidgetTypeEntry and the registration below share one instance.
		const registry = require('../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js')
		const Modal = require('../../src/dialogs/CnAddWidgetModal.vue').default
		registry.registerDashboardWidget('owns-title-test', {
			renderer: { name: 'R' },
			form: fakeForm(),
			defaultContent: {},
			displayName: 'Owns title',
			icon: 'Star',
			ownsTitle: true,
		})
		registry.registerDashboardWidget('plain-title-test', {
			renderer: { name: 'R' },
			form: fakeForm(),
			defaultContent: {},
			displayName: 'Plain',
			icon: 'Star',
		})
		const wrapper = mount(Modal, { propsData: { show: true } })
		wrapper.vm.state.type = 'owns-title-test'
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.activeTypeOwnsTitle).toBe(true)
		wrapper.vm.state.type = 'plain-title-test'
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.activeTypeOwnsTitle).toBe(false)
	})

	it('mounts the first available type\'s sub-form on open', () => {
		const { CnAddWidgetModal } = loadModal({ label: { displayName: 'Label' } })
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true } })
		expect(wrapper.find('.fake-form').exists()).toBe(true)
		expect(wrapper.vm.state.type).toBe('label')
	})

	it('offers a detail-only type only when surface="detail-page"', () => {
		const { CnAddWidgetModal, registry } = loadModal({ label: { displayName: 'Label' } })
		// A detail-only type (mirrors the real `data` widget).
		registry.registerDashboardWidget('data', {
			renderer: { name: 'R' },
			form: fakeForm(),
			defaultContent: {},
			displayName: 'Object data',
			icon: 'Star',
			surfaces: ['detail-page'],
		})
		// Default (dashboard) surface excludes it.
		const dash = mount(CnAddWidgetModal, { propsData: { show: true } })
		expect(dash.findAll('option').map((o) => o.attributes('value'))).not.toContain('data')
		// Detail surface includes it (alongside the universal type).
		const detail = mount(CnAddWidgetModal, { propsData: { show: true, surface: 'detail-page' } })
		const values = detail.findAll('option').map((o) => o.attributes('value'))
		expect(values).toContain('data')
		expect(values).toContain('label')
	})

	it('disables submit while the sub-form is invalid and shows the first error', async () => {
		const { CnAddWidgetModal } = loadModal({
			label: { form: fakeForm({ errors: ['Label is required'] }) },
		})
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true } })
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.isValid).toBe(false)
		expect(wrapper.vm.firstError).toBe('Label is required')
		const saveBtn = wrapper.find('[data-testid="add-widget-save"]')
		expect(saveBtn.attributes('disabled')).toBeDefined()
	})

	it('hides the __no-active-form__ sentinel from firstError', async () => {
		const { CnAddWidgetModal } = loadModal({})
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true } })
		await wrapper.vm.$nextTick()
		// no types → no active form → sentinel, but firstError stays empty
		expect(wrapper.vm.isValid).toBe(false)
		expect(wrapper.vm.firstError).toBe('')
		expect(wrapper.find('.cn-add-widget-modal__empty').exists()).toBe(true)
	})

	it('enables submit and emits the assembled payload when valid', async () => {
		const { CnAddWidgetModal } = loadModal({
			label: { form: fakeForm({ errors: [], assembled: { text: 'hi' } }) },
		})
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true } })
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.isValid).toBe(true)
		wrapper.find('[data-testid="add-widget-save"]').trigger('click')
		expect(wrapper.emitted('submit')).toBeTruthy()
		expect(wrapper.emitted('submit')[0][0]).toEqual({
			type: 'label',
			content: { text: 'hi' },
			chrome: { showTitle: true, customTitle: '', customIcon: '', backgroundColor: '' },
		})
	})

	it('carries the edited Appearance chrome in the submit payload', async () => {
		const { CnAddWidgetModal } = loadModal({
			label: { form: fakeForm({ errors: [], assembled: { text: 'hi' } }) },
		})
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true } })
		await wrapper.vm.$nextTick()
		// edit the chrome as the user would via the Appearance controls
		wrapper.vm.chrome.showTitle = true
		wrapper.vm.chrome.customTitle = 'My widget'
		wrapper.vm.chrome.customIcon = 'icon-star'
		wrapper.vm.chrome.backgroundColor = '#ff0000'
		wrapper.find('[data-testid="add-widget-save"]').trigger('click')
		expect(wrapper.emitted('submit')[0][0].chrome).toEqual({
			showTitle: true,
			customTitle: 'My widget',
			customIcon: 'icon-star',
			backgroundColor: '#ff0000',
		})
	})

	it('seeds the chrome from an edited placement (round-trip)', async () => {
		const { CnAddWidgetModal } = loadModal({
			label: { form: fakeForm({ errors: [], assembled: { text: 'hi' } }) },
		})
		const editingWidget = { type: 'label', content: { text: 'hi' }, showTitle: 0, customTitle: 'Seeded', customIcon: 'icon-files', styleConfig: { backgroundColor: '#00ff00' } }
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true, editingWidget } })
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.chrome).toEqual({
			showTitle: false,
			customTitle: 'Seeded',
			customIcon: 'icon-files',
			backgroundColor: '#00ff00',
		})
	})

	it('edit-open: Save stays disabled until a chrome-only change (e.g. Show title)', async () => {
		// Regression: the modal instance persists across open/close (`:show`
		// toggles it), so `mounted()`'s one-time revalidation does not fire on a
		// later edit-open. The gate must (a) become valid on open without a form
		// input, and (b) require an actual change — including a chrome-only one
		// like toggling "Show title" — before enabling Save.
		const { CnAddWidgetModal } = loadModal({
			label: { form: fakeForm({ errors: [], assembled: { text: 'hi' } }) },
		})
		// Mount closed so mounted() runs while there is no active sub-form.
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: false } })
		await wrapper.vm.$nextTick()
		// Open in edit mode via the `show` watcher (not initial mount).
		wrapper.setProps({ show: true, editingWidget: { type: 'label', content: { text: 'hi' } } })
		await flushPromises()

		// Valid, but unchanged → Save disabled.
		expect(wrapper.vm.isValid).toBe(true)
		expect(wrapper.vm.isDirty).toBe(false)
		expect(wrapper.find('[data-testid="add-widget-save"]').attributes('disabled')).toBeDefined()

		// Toggling chrome only (no form input) is recognised as a change.
		wrapper.vm.chrome.showTitle = !wrapper.vm.chrome.showTitle
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.isDirty).toBe(true)
		expect(wrapper.vm.canSubmit).toBe(true)
		expect(wrapper.find('[data-testid="add-widget-save"]').attributes('disabled')).toBeUndefined()
	})

	it('preselectedType hides the picker and opens directly on that type', () => {
		const { CnAddWidgetModal } = loadModal({
			label: { displayName: 'Label' },
			tile: { displayName: 'Tile' },
		})
		const wrapper = mount(CnAddWidgetModal, {
			propsData: { show: true, preselectedType: 'tile' },
		})
		expect(wrapper.find('[data-testid="widget-type-select"]').exists()).toBe(false)
		expect(wrapper.vm.state.type).toBe('tile')
	})

	it('initialType opens on that type and keeps the picker visible and changeable', async () => {
		const { CnAddWidgetModal } = loadModal({
			label: { displayName: 'Label', defaultContent: { text: 'l' } },
			tile: { displayName: 'Tile', defaultContent: { title: '' } },
		})
		const wrapper = mount(CnAddWidgetModal, {
			propsData: { show: true, initialType: 'tile' },
		})
		const select = wrapper.find('[data-testid="widget-type-select"]')
		expect(select.exists()).toBe(true)
		expect(wrapper.vm.state.type).toBe('tile')
		expect(wrapper.vm.state.content).toEqual({ title: '' })

		wrapper.vm.state.type = 'label'
		wrapper.vm.onTypeSwitch()
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.state.content).toEqual({ text: 'l' })
	})

	it('initialType that is not a registered type falls back to the first type', () => {
		const { CnAddWidgetModal } = loadModal({
			label: { displayName: 'Label' },
			tile: { displayName: 'Tile' },
		})
		const wrapper = mount(CnAddWidgetModal, {
			propsData: { show: true, initialType: 'nope' },
		})
		expect(wrapper.vm.state.type).toBe(wrapper.vm.availableTypes[0])
	})

	it('preselectedType wins over initialType and still hides the picker', () => {
		const { CnAddWidgetModal } = loadModal({
			label: { displayName: 'Label' },
			tile: { displayName: 'Tile' },
		})
		const wrapper = mount(CnAddWidgetModal, {
			propsData: { show: true, preselectedType: 'label', initialType: 'tile' },
		})
		expect(wrapper.find('[data-testid="widget-type-select"]').exists()).toBe(false)
		expect(wrapper.vm.state.type).toBe('label')
	})

	it('a new initialType while open re-seeds the form on that type', async () => {
		const { CnAddWidgetModal } = loadModal({
			label: { displayName: 'Label', defaultContent: { text: 'l' } },
			tile: { displayName: 'Tile', defaultContent: { title: '' } },
		})
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true } })
		await wrapper.setProps({ initialType: 'tile' })
		expect(wrapper.vm.state.type).toBe('tile')
	})

	it('edit mode hides the picker, pre-fills content, and relabels', () => {
		const { CnAddWidgetModal } = loadModal({
			header: { defaultContent: { title: '', subtitle: '' }, displayName: 'Header' },
		})
		const wrapper = mount(CnAddWidgetModal, {
			propsData: {
				show: true,
				editingWidget: { type: 'header', content: { title: 'Hello' } },
			},
		})
		expect(wrapper.find('[data-testid="widget-type-select"]').exists()).toBe(false)
		expect(wrapper.vm.state.type).toBe('header')
		// merged: persisted title over defaults, subtitle keeps default
		expect(wrapper.vm.state.content).toEqual({ title: 'Hello', subtitle: '' })
		expect(wrapper.vm.modalTitle).toBe('Set up widget: Header')
		expect(wrapper.vm.submitLabel).toBe('Save')
	})

	it('switching type resets the sub-form content to the new defaults', async () => {
		const { CnAddWidgetModal } = loadModal({
			label: { defaultContent: { text: 'l' } },
			text: { defaultContent: { body: 't' } },
		})
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true } })
		// start on label, simulate in-progress edit
		wrapper.vm.state.content = { text: 'in-progress' }
		// switch type via the select
		wrapper.vm.state.type = 'text'
		wrapper.vm.onTypeSwitch()
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.state.content).toEqual({ body: 't' })
	})

	it('cancel emits close and never submit', () => {
		const { CnAddWidgetModal } = loadModal({ label: {} })
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true } })
		wrapper.vm.onCancel()
		expect(wrapper.emitted('close')).toBeTruthy()
		expect(wrapper.emitted('submit')).toBeFalsy()
	})

	it('the Cancel button emits cancel, then close; the close button and Esc emit only close (launchpad#3500)', () => {
		const { CnAddWidgetModal } = loadModal({ label: {} })
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true, preselectedType: 'label' } })
		wrapper.vm.onCancelButton()
		expect(wrapper.emitted('cancel')).toHaveLength(1)
		expect(wrapper.emitted('close')).toHaveLength(1)

		const other = mount(CnAddWidgetModal, { propsData: { show: true } })
		other.vm.onKeydown({ key: 'Escape' })
		other.findComponent({ name: 'NcDialog' }).vm.$emit('closing')
		expect(other.emitted('close')).toHaveLength(2)
		expect(other.emitted('cancel')).toBeFalsy()
	})

	it('a click on the backdrop closes the dialog: NcDialog is told to close on an outside click', () => {
		const { CnAddWidgetModal } = loadModal({ label: {} })
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true } })
		const dialog = wrapper.findComponent({ name: 'NcDialog' })
		expect(dialog.vm.$attrs.closeOnClickOutside).toBe(true)
		dialog.vm.$emit('closing')
		expect(wrapper.emitted('close')).toBeTruthy()
		expect(wrapper.emitted('submit')).toBeFalsy()
	})

	it('Esc emits close and never submit', () => {
		const { CnAddWidgetModal } = loadModal({ label: {} })
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true } })
		wrapper.vm.onKeydown({ key: 'Escape' })
		expect(wrapper.emitted('close')).toBeTruthy()
		expect(wrapper.emitted('submit')).toBeFalsy()
	})

	it('onSubmit is a no-op when invalid', () => {
		const { CnAddWidgetModal } = loadModal({
			label: { form: fakeForm({ errors: ['nope'] }) },
		})
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true } })
		wrapper.vm.onSubmit()
		expect(wrapper.emitted('submit')).toBeFalsy()
	})

	it('awaits the sub-form commit() before emitting submit', async () => {
		const order = []
		const commit = jest.fn(async () => {
			order.push('commit')
		})
		const { CnAddWidgetModal } = loadModal({
			label: { form: fakeForm({ errors: [], assembled: { text: 'hi' }, commit }) },
		})
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true } })
		await wrapper.vm.$nextTick()
		await wrapper.vm.onSubmit()
		expect(commit).toHaveBeenCalledTimes(1)
		order.push('emit')
		expect(order).toEqual(['commit', 'emit'])
		expect(wrapper.emitted('submit')).toBeTruthy()
		expect(wrapper.vm.submitting).toBe(false)
	})

	it('a commit() rejection blocks the submit emit and keeps the modal open', async () => {
		const commit = jest.fn().mockRejectedValue(new Error('upload failed'))
		const { CnAddWidgetModal } = loadModal({
			label: { form: fakeForm({ errors: [], assembled: { text: 'hi' }, commit }) },
		})
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true } })
		await wrapper.vm.$nextTick()
		await wrapper.vm.onSubmit()
		expect(commit).toHaveBeenCalledTimes(1)
		expect(wrapper.emitted('submit')).toBeFalsy()
		expect(wrapper.vm.submitting).toBe(false)
	})

	it('does not close (cancel/Esc) while a commit() is in flight', async () => {
		let resolveCommit
		const commit = jest.fn(() => new Promise((res) => {
			resolveCommit = res
		}))
		const { CnAddWidgetModal } = loadModal({
			label: { form: fakeForm({ errors: [], assembled: { text: 'hi' }, commit }) },
		})
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true } })
		await wrapper.vm.$nextTick()

		const submitPromise = wrapper.vm.onSubmit()
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.submitting).toBe(true)

		// Cancel button / backdrop and Esc must be ignored while uploading.
		wrapper.vm.onCancel()
		wrapper.vm.onKeydown({ key: 'Escape' })
		expect(wrapper.emitted('close')).toBeFalsy()

		// Once the upload finishes, dismissal works again.
		resolveCommit()
		await submitPromise
		expect(wrapper.vm.submitting).toBe(false)
		wrapper.vm.onCancel()
		expect(wrapper.emitted('close')).toBeTruthy()
	})

	it('forwards fileUploadFn to the active sub-form as file-upload-fn', async () => {
		const fileUploadFn = jest.fn()
		const { CnAddWidgetModal } = loadModal({
			label: { form: fakeForm({ errors: [], assembled: { text: 'hi' } }) },
		})
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true, fileUploadFn } })
		await wrapper.vm.$nextTick()
		expect(wrapper.findComponent({ name: 'FakeForm' }).props('fileUploadFn')).toBe(fileUploadFn)
	})
})
