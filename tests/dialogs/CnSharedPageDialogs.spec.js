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

	it('shows the slug beside the category: derived from the name until typed (board BqSaveBlock)', async () => {
		const wrapper = mount(CnSaveBlockDialog, { props: { open: true, initialName: 'Waste calendar' } })
		expect(wrapper.find('[data-testid="cn-save-block-slug"]').exists()).toBe(true)
		expect(wrapper.vm.slug).toBe('waste-calendar')
		wrapper.vm.editSlug('Bins Week')
		await wrapper.vm.$nextTick()
		await wrapper.find('[data-testid="cn-save-block-save"]').trigger('click')
		expect(wrapper.emitted('save')[0][0].slug).toBe('bins-week')
		wrapper.vm.editSlug('')
		expect(wrapper.vm.slug).toBe('waste-calendar')
	})

	it('names a section of several widgets and shows the host errors', () => {
		const wrapper = mount(CnSaveBlockDialog, { props: { open: true, widgetCount: 3, errors: ['That name is already used.'] } })
		expect(wrapper.vm.dialogTitle).toBe('Save widgets as a block')
		expect(wrapper.find('[data-testid="cn-save-block-intro"]').text()).toContain('3 selected widgets')
		expect(wrapper.find('[data-testid="cn-save-block-error"]').text()).toBe('That name is already used.')
	})
})

describe('CnPageHistoryDialog', () => {
	const { flushPromises } = require('@vue/test-utils')
	const CnPageHistoryDialog = require('../../src/dialogs/CnPageHistoryDialog.vue').default

	it('lists the versions the host loads and restores one', async () => {
		const load = jest.fn().mockResolvedValue([
			{ id: 'v2', savedAt: '2026-12-07T09:12:00Z', by: 'Pieter Jansen' },
			{ id: 'v1', savedAt: '2026-12-01T08:00:00Z', by: '', restorable: false },
		])
		const wrapper = mount(CnPageHistoryDialog, { props: { open: true, load } })
		await flushPromises()
		expect(load).toHaveBeenCalledTimes(1)
		const versions = wrapper.findAll('[data-testid="cn-page-history-version"]')
		expect(versions).toHaveLength(2)
		expect(versions[0].text()).toContain('by Pieter Jansen')
		expect(versions[1].text()).toContain('an unknown editor')
		expect(versions[1].find('[data-testid="cn-page-history-restore"]').exists()).toBe(false)
		await versions[0].find('[data-testid="cn-page-history-restore"]').trigger('click')
		expect(wrapper.emitted('restore')[0][0].id).toBe('v2')
	})

	it('speaks of published versions for a page whose history is its publications', async () => {
		const load = jest.fn().mockResolvedValue([{ id: 'v1', publishedAt: '2026-12-07T09:12:00Z', by: 'Pieter Jansen' }])
		const wrapper = mount(CnPageHistoryDialog, { props: { open: true, load, published: true } })
		await flushPromises()
		expect(wrapper.text()).toContain('The published versions of this page')
		const line = wrapper.find('[data-testid="cn-page-history-version"]').text()
		expect(line).toContain('Published on')
		expect(line).toContain('2026')
		const empty = mount(CnPageHistoryDialog, { props: { open: true, load: () => Promise.resolve([]), published: true } })
		await flushPromises()
		expect(empty.find('[data-testid="cn-page-history-empty"]').text()).toBe('This page has no published versions yet.')
	})

	it('says when the history could not be loaded, or is empty', async () => {
		const failing = mount(CnPageHistoryDialog, { props: { open: true, load: () => Promise.reject(new Error('no')) } })
		const empty = mount(CnPageHistoryDialog, { props: { open: true, load: () => Promise.resolve([]) } })
		await flushPromises()
		expect(failing.find('[data-testid="cn-page-history-error"]').exists()).toBe(true)
		expect(empty.find('[data-testid="cn-page-history-empty"]').exists()).toBe(true)
	})
})

describe('CnResetLayoutDialog', () => {
	const CnResetLayoutDialog = require('../../src/dialogs/CnResetLayoutDialog.vue').default

	it('names where the layout comes from and confirms', async () => {
		const wrapper = mount(CnResetLayoutDialog, { props: { open: true, sourceName: 'Managers' } })
		expect(wrapper.find('[data-testid="cn-reset-layout-sentence"]').text()).toBe('The page gets the layout of Managers again. Your own changes to the layout go.')
		await wrapper.find('[data-testid="cn-reset-layout-confirm"]').trigger('click')
		await wrapper.find('[data-testid="cn-reset-layout-cancel"]').trigger('click')
		expect(wrapper.emitted('confirm')).toHaveLength(1)
		expect(wrapper.emitted('close')).toHaveLength(1)
	})

	it('speaks of the default layout without a source', () => {
		const wrapper = mount(CnResetLayoutDialog, { props: { open: true } })
		expect(wrapper.find('[data-testid="cn-reset-layout-sentence"]').text()).toContain('the default layout')
	})
})
