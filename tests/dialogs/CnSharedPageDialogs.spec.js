/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The shared publish and save-as-block dialogs (hydra change
 * shared-page-editor-kit, shared dialogs).
 */

import { mount } from '@vue/test-utils'
import CnPublishPageDialog from '../../src/dialogs/CnPublishPageDialog.vue'
import CnSaveBlockDialog, { blockSlug } from '../../src/dialogs/CnSaveBlockDialog.vue'

describe('CnPublishPageDialog', () => {
	it('says a public page is readable without signing in, and where', async () => {
		const wrapper = mount(CnPublishPageDialog, { props: { open: true, public: true, address: 'https://example.org/afval' } })
		expect(wrapper.find('[data-testid="cn-publish-page-lead"]').text()).toBe('Anyone can read this page, without signing in.')
		expect(wrapper.find('[data-testid="cn-publish-page-address"]').attributes('href')).toBe('https://example.org/afval')
		await wrapper.find('[data-testid="cn-publish-page-confirm"]').trigger('click')
		await wrapper.find('[data-testid="cn-publish-page-cancel"]').trigger('click')
		expect(wrapper.emitted('close')).toEqual([[true], [false]])
	})

	it('says who sees an internal page', () => {
		const wrapper = mount(CnPublishPageDialog, { props: { open: true } })
		expect(wrapper.find('[data-testid="cn-publish-page-lead"]').text()).toBe('Everyone who can open this page sees the new version.')
		expect(wrapper.find('[data-testid="cn-publish-page-address"]').exists()).toBe(false)
	})
})

describe('CnSaveBlockDialog', () => {
	it('makes a kebab-case slug of at most 48 characters', () => {
		expect(blockSlug('Afval ophalen: één kalender!')).toBe('afval-ophalen-een-kalender')
		expect(blockSlug('x'.repeat(60))).toHaveLength(48)
		expect(blockSlug('!!!')).toBe('')
	})

	it('emits the block and needs a name', async () => {
		const wrapper = mount(CnSaveBlockDialog, { props: { open: true, initialName: '' } })
		const save = () => wrapper.find('[data-testid="cn-save-block-save"]')
		expect(save().attributes('disabled')).toBeDefined()
		wrapper.vm.form.name = ' Waste calendar '
		wrapper.vm.form.category = 'Forms'
		await wrapper.vm.$nextTick()
		await save().trigger('click')
		expect(wrapper.emitted('save')[0][0]).toEqual({ name: 'Waste calendar', slug: 'waste-calendar', description: '', category: 'Forms' })
	})

	it('names a section of several widgets and shows the host errors', () => {
		const wrapper = mount(CnSaveBlockDialog, { props: { open: true, widgetCount: 3, errors: ['That name is already used.'] } })
		expect(wrapper.vm.dialogTitle).toBe('Save widgets as a block')
		expect(wrapper.find('[data-testid="cn-save-block-intro"]').text()).toContain('3 selected widgets')
		expect(wrapper.find('[data-testid="cn-save-block-error"]').text()).toBe('That name is already used.')
	})
})
