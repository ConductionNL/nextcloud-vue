/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnWidgetSettingsModal: the one settings window (hydra change
 * shared-page-editor-kit, board LpConfigureWidget): the type's form on
 * Content, the chrome on Appearance.
 */

import { mount } from '@vue/test-utils'
import { computed, h, inject } from 'vue'
import CnWidgetSettingsModal from '../../src/dialogs/CnWidgetSettingsModal.vue'
import { dashboardWidgetRegistry, registerDashboardWidget } from '../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js'

let formErrors = []
let seenContext = null

const KpiForm = {
	name: 'KpiForm',
	props: {
		editingWidget: { type: Object, default: null },
		fileUploadFn: { type: Function, default: null },
		calendarsFetcher: { type: Function, default: null },
	},
	emits: ['update:content'],
	setup() {
		const ctx = inject('cnObjectContext', null)
		return { ctx }
	},
	mounted() {
		seenContext = this.ctx && 'value' in this.ctx ? this.ctx.value : this.ctx
		this.$emit('update:content', { label: 'Open cases' })
	},
	methods: {
		validate() {
			return formErrors
		},
	},
	render() {
		return h('div', { 'data-testid': 'kpi-form' }, 'kpi form')
	},
}

const PreviewRenderer = {
	name: 'PreviewRenderer',
	props: { content: { type: Object, default: () => ({}) }, preview: { type: Boolean, default: false } },
	render() {
		return h('div', { 'data-testid': 'preview-renderer', 'data-preview': String(this.preview) }, this.content.label || '')
	},
}

beforeAll(() => {
	registerDashboardWidget('test-kpi', { renderer: KpiForm, form: KpiForm, defaultContent: {}, displayName: 'KPI' })
	registerDashboardWidget('test-previewed', { renderer: PreviewRenderer, form: KpiForm, defaultContent: {}, displayName: 'Previewed', preview: true })
	registerDashboardWidget('test-plain', { renderer: KpiForm, form: KpiForm, defaultContent: {}, displayName: 'Plain', noChrome: true })
})

afterAll(() => {
	delete dashboardWidgetRegistry['test-kpi']
	delete dashboardWidgetRegistry['test-plain']
	delete dashboardWidgetRegistry['test-previewed']
})

beforeEach(() => {
	formErrors = []
})

/**
 * @param {object} widget The widget.
 * @return {object} The wrapper.
 */
function mountSettings(widget, props = {}) {
	return mount(CnWidgetSettingsModal, { props: { open: true, widget, pageName: 'My workspace', ...props } })
}

const style = (wrapper) => wrapper.findComponent({ name: 'CnWidgetStyleEditorModal' })

describe('CnWidgetSettingsModal', () => {
	it('names the widget type in the title (board LpConfigureWidget)', () => {
		expect(style(mountSettings({ type: 'test-kpi', content: {} })).props('title')).toBe('Widget settings: KPI')
	})

	it('keeps the host\'s title, and falls back to plain without a known type', () => {
		expect(style(mountSettings({ type: 'test-kpi', content: {} }, { title: 'Tile' })).props('title')).toBe('Tile')
		expect(style(mountSettings({ type: 'no-such-type', content: {} })).props('title')).toBe('Widget settings')
	})

	it('provides dataContext to the type form as cnObjectContext', () => {
		seenContext = undefined
		mount(CnWidgetSettingsModal, {
			props: { open: true, widget: { type: 'test-kpi', content: {} }, dataContext: { register: 'zaken', schema: 'zaak' } },
		})
		expect(seenContext).toEqual({ register: 'zaken', schema: 'zaak' })
	})

	it('keeps the surrounding cnObjectContext without dataContext', () => {
		seenContext = undefined
		mount(CnWidgetSettingsModal, {
			props: { open: true, widget: { type: 'test-kpi', content: {} } },
			global: { provide: { cnObjectContext: computed(() => ({ register: 'r', schema: 's' })) } },
		})
		expect(seenContext).toEqual({ register: 'r', schema: 's' })
	})

	it('provides null without dataContext or a surrounding context', () => {
		seenContext = undefined
		mountSettings({ type: 'test-kpi', content: {} })
		expect(seenContext).toBeNull()
	})

	it('shows the host notices above the form, warning by default', () => {
		const notices = [
			{ id: 'dim', text: 'This dashboard does not publish the filter "status".', dismissible: true },
			{ text: 'Shown read-only.', type: 'info' },
		]
		const wrapper = mountSettings({ type: 'test-kpi', title: 'KPI', content: {} }, { notices })
		const cards = wrapper.findAll('[data-testid="cn-widget-settings-notice"]')
		expect(cards).toHaveLength(2)
		expect(cards[0].text()).toContain('does not publish the filter')
		expect(cards.map((card) => card.attributes('type'))).toEqual(['warning', 'info'])
		expect(cards[1].find('[data-testid="cn-widget-settings-notice-dismiss"]').exists()).toBe(false)
	})

	it('passes Dismiss on with the notice id, or its index', async () => {
		const notices = [{ id: 'dim', text: 'One', dismissible: true }, { text: 'Two', dismissible: true }]
		const wrapper = mountSettings({ type: 'test-kpi', title: 'KPI', content: {} }, { notices })
		const buttons = wrapper.findAll('[data-testid="cn-widget-settings-notice-dismiss"]')
		await buttons[0].trigger('click')
		await buttons[1].trigger('click')
		expect(wrapper.emitted('dismiss-notice')).toEqual([['dim'], [1]])
	})

	it('shows no notice block without notices', () => {
		const wrapper = mountSettings({ type: 'test-kpi', title: 'KPI', content: {} })
		expect(wrapper.find('[data-testid="cn-widget-settings-notices"]').exists()).toBe(false)
	})

	it('opens on Content with the type form and hides the appearance (layout tabs)', () => {
		const wrapper = mountSettings({ type: 'test-kpi', title: 'KPI', content: {} }, { layout: 'tabs' })
		expect(wrapper.find('[data-testid="cn-widget-settings-tab-content"]').attributes('aria-selected')).toBe('true')
		expect(wrapper.find('[data-testid="kpi-form"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-widget-settings-appearance"]').isVisible()).toBe(false)
	})

	it('shows the appearance on its tab (layout tabs)', async () => {
		const wrapper = mountSettings({ type: 'test-kpi', title: 'KPI', content: {} }, { layout: 'tabs' })
		await wrapper.find('[data-testid="cn-widget-settings-tab-appearance"]').trigger('click')
		expect(wrapper.find('[data-testid="cn-widget-settings-appearance"]').isVisible()).toBe(true)
		expect(wrapper.find('[data-testid="cn-widget-settings-content"]').isVisible()).toBe(false)
	})

	it('saves content and chrome onto the widget and emits it', async () => {
		const widget = { type: 'test-kpi', title: 'KPI', content: {} }
		const wrapper = mountSettings(widget)
		style(wrapper).vm.draft.customTitle = 'Cases'
		style(wrapper).vm.onSave()
		expect(widget.content).toEqual({ label: 'Open cases' })
		expect(widget.customTitle).toBe('Cases')
		expect(wrapper.emitted('save')).toHaveLength(1)
	})

	it('blocks Save on form errors and goes back to Content (layout tabs)', async () => {
		formErrors = ['Choose a register']
		const widget = { type: 'test-kpi', title: 'KPI', content: {} }
		const wrapper = mountSettings(widget, { layout: 'tabs' })
		await wrapper.find('[data-testid="cn-widget-settings-tab-appearance"]').trigger('click')
		style(wrapper).vm.onSave()
		await wrapper.vm.$nextTick()
		expect(wrapper.emitted('save')).toBeUndefined()
		expect(wrapper.find('[data-testid="cn-widget-settings-tab-content"]').attributes('aria-selected')).toBe('true')
	})

	it('draws one scrolling form by default: Content then Appearance, no tabs (board LpConfigureWidget)', () => {
		const wrapper = mountSettings({ type: 'test-kpi', title: 'KPI', content: {} })
		expect(wrapper.find('[data-testid="cn-widget-settings-tab-content"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-widget-settings-heading-content"]').text()).toBe('Content')
		expect(wrapper.find('[data-testid="cn-widget-settings-heading-appearance"]').text()).toBe('Appearance')
		expect(wrapper.find('[data-testid="kpi-form"]').isVisible()).toBe(true)
		expect(wrapper.find('[data-testid="cn-widget-settings-appearance"]').isVisible()).toBe(true)
		const html = wrapper.html()
		expect(html.indexOf('cn-widget-settings-heading-content')).toBeLessThan(html.indexOf('cn-widget-settings-heading-appearance'))
	})

	it('blocks Save on form errors in the scrolling form', async () => {
		formErrors = ['Choose a register']
		const widget = { type: 'test-kpi', title: 'KPI', content: {} }
		const wrapper = mountSettings(widget)
		style(wrapper).vm.onSave()
		await wrapper.vm.$nextTick()
		expect(wrapper.emitted('save')).toBeUndefined()
		expect(wrapper.text()).toContain('Choose a register')
	})

	it('leaves the Appearance part out with appearance off, and Save writes only content', async () => {
		const widget = { type: 'test-kpi', title: 'KPI', content: {} }
		const wrapper = mountSettings(widget, { appearance: false })
		expect(wrapper.find('[data-testid="cn-widget-settings-appearance"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-widget-settings-heading-content"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="kpi-form"]').exists()).toBe(true)
		style(wrapper).vm.onSave()
		expect(widget.content).toEqual({ label: 'Open cases' })
		expect(widget).not.toHaveProperty('styleConfig')
		expect(widget).not.toHaveProperty('showTitle')
		expect(wrapper.emitted('save')).toHaveLength(1)
	})

	it('shows no Appearance for a type registered noChrome, as CnAddWidgetModal', () => {
		const widget = { type: 'test-plain', content: {} }
		const wrapper = mountSettings(widget)
		expect(wrapper.find('[data-testid="cn-widget-settings-appearance"]').exists()).toBe(false)
		style(wrapper).vm.onSave()
		expect(widget).not.toHaveProperty('styleConfig')
		expect(widget.content).toEqual({ label: 'Open cases' })
	})

	it('draws the Preview below the form with the draft content (board Voorbeeld)', async () => {
		const wrapper = mountSettings({ type: 'test-previewed', title: 'Wait', content: {}, showTitle: true, customTitle: 'Waiting time' })
		await wrapper.vm.$nextTick()
		const preview = wrapper.find('[data-testid="cn-widget-settings-preview"]')
		expect(preview.exists()).toBe(true)
		expect(preview.text()).toContain('Waiting time')
		const drawn = preview.find('[data-testid="preview-renderer"]')
		expect(drawn.text()).toBe('Open cases')
		expect(drawn.attributes('data-preview')).toBe('true')
	})

	it('draws no Preview for a type without a preview renderer', () => {
		const wrapper = mountSettings({ type: 'test-kpi', title: 'KPI', content: {} })
		expect(wrapper.find('[data-testid="cn-widget-settings-preview"]').exists()).toBe(false)
	})

	it('leaves the widget untouched when Save is blocked', () => {
		formErrors = ['Choose a register']
		const widget = { type: 'test-kpi', title: 'KPI', content: {} }
		const wrapper = mountSettings(widget)
		style(wrapper).vm.onSave()
		expect(widget).toEqual({ type: 'test-kpi', title: 'KPI', content: {} })
	})

	it('draws no headings for a type without a form', () => {
		const wrapper = mountSettings({ type: 'unknown-type', title: 'Clock' })
		expect(wrapper.find('[data-testid="cn-widget-settings-heading-content"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-widget-settings-heading-appearance"]').exists()).toBe(false)
	})

	it('shows the appearance alone, without tabs, for a type without a form', () => {
		const wrapper = mountSettings({ type: 'unknown-type', title: 'Clock' })
		expect(wrapper.find('[data-testid="cn-widget-settings-tab-content"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-widget-settings-appearance"]').isVisible()).toBe(true)
	})

	it('names the window and the page', () => {
		const wrapper = mountSettings({ type: 'test-kpi', title: 'KPI', content: {} })
		expect(style(wrapper).props('title')).toBe('Widget settings: KPI')
		expect(style(wrapper).props('kicker')).toBe('My workspace')
	})

	it('passes Cancel on as close', () => {
		const wrapper = mountSettings({ type: 'test-kpi', title: 'KPI', content: {} })
		style(wrapper).vm.onCancel()
		expect(wrapper.emitted('close')).toHaveLength(1)
	})

	it('hands the upload and calendar loaders to the type form', () => {
		const fileUploadFn = async () => 'https://example.test/a.png'
		const calendarsFetcher = async () => []
		const wrapper = mount(CnWidgetSettingsModal, {
			props: { open: true, widget: { type: 'test-kpi', content: {} }, fileUploadFn, calendarsFetcher },
		})
		const form = wrapper.findComponent({ name: 'KpiForm' })
		expect(form.props('fileUploadFn')).toBe(fileUploadFn)
		expect(form.props('calendarsFetcher')).toBe(calendarsFetcher)
	})

	it('shows a language switch and a translatable title for a page with two languages', async () => {
		const uploadFn = async () => ({ url: 'https://example.test/i.png' })
		const wrapper = mount(CnWidgetSettingsModal, {
			props: { open: true, widget: { type: 'none', showTitle: true, customTitle: 'Nieuws' }, languages: { primary: 'nl', available: ['nl', 'en'] }, uploadFn },
		})
		expect(wrapper.findComponent({ name: 'CnLanguageSwitch' }).exists()).toBe(true)
		expect(wrapper.findComponent({ name: 'CnTranslatableTextField' }).exists()).toBe(true)
		expect(wrapper.findComponent({ name: 'CnIconBrowser' }).props('uploadFn')).toBe(uploadFn)
	})

	it('keeps a plain title field and no switch without languages', () => {
		const wrapper = mount(CnWidgetSettingsModal, { props: { open: true, widget: { type: 'none', showTitle: true } } })
		expect(wrapper.findComponent({ name: 'CnLanguageSwitch' }).exists()).toBe(false)
		expect(wrapper.findComponent({ name: 'CnTranslatableTextField' }).exists()).toBe(false)
	})
})
