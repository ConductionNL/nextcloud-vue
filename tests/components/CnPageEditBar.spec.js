/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnPageEditBar: the shared edit bar (board LpEdit; hydra change
 * shared-page-editor-kit), moved from launchpad's DashboardEditBar.
 */

import { mount } from '@vue/test-utils'
import CnPageEditBar from '../../src/components/CnPageEditBar/CnPageEditBar.vue'

const bar = (props = {}) => mount(CnPageEditBar, { props: { pageName: 'My workspace', ...props } })
const find = (wrapper, id) => wrapper.find(`[data-testid="cn-page-edit-bar-${id}"]`)

describe('CnPageEditBar', () => {
	it('names the page being edited, also as the tooltip', () => {
		const title = bar().find('.cn-page-edit-bar__title')
		expect(title.text()).toBe('You are editing My workspace')
		expect(title.attributes('title')).toBe('You are editing My workspace')
		expect(bar({ title: 'Editing the start page' }).find('.cn-page-edit-bar__title').text()).toBe('Editing the start page')
		expect(bar({ pageName: '' }).find('.cn-page-edit-bar__title').text()).toBe('Edit page')
	})

	it('shows No changes, or the draft count, and only allows Save with changes', () => {
		const clean = bar()
		expect(find(clean, 'draft').text()).toBe('No changes')
		expect(find(clean, 'save').attributes('disabled')).toBeDefined()
		const dirty = bar({ changeCount: 2 })
		expect(find(dirty, 'draft').text()).toBe('Draft · 2 changes')
		expect(find(dirty, 'draft').classes()).toContain('cn-page-edit-bar__pill--dirty')
		expect(find(dirty, 'save').attributes('disabled')).toBeUndefined()
		expect(find(bar({ changeCount: 2, saving: true }), 'save').attributes('disabled')).toBeDefined()
	})

	it('offers the column choices and marks the current one', async () => {
		const wrapper = bar({ columns: 8 })
		expect(find(wrapper, 'columns-8').attributes('aria-pressed')).toBe('true')
		expect(find(wrapper, 'columns-12').attributes('aria-pressed')).toBe('false')
		await find(wrapper, 'columns-6').trigger('click')
		expect(wrapper.emitted('set-columns')[0]).toEqual([6])
		expect(find(bar({ columnChoices: [12] }), 'columns').exists()).toBe(false)
	})

	it('emits each control', async () => {
		const wrapper = bar({ showSettings: true, undoable: true, canUndo: true, canRedo: true, changeCount: 1 })
		for (const [id, event] of [['add-widget', 'add-widget'], ['settings', 'open-settings'], ['undo', 'undo'], ['redo', 'redo'], ['cancel', 'cancel'], ['save', 'save']]) {
			await find(wrapper, id).trigger('click')
			expect(wrapper.emitted(event)).toHaveLength(1)
		}
		await wrapper.trigger('keydown', { key: 'Escape' })
		expect(wrapper.emitted('leave')).toHaveLength(1)
	})

	it('hides settings and undo unless asked, and the draft parts for a host that saves itself', () => {
		const plain = bar()
		expect(find(plain, 'settings').exists()).toBe(false)
		expect(find(plain, 'undo').exists()).toBe(false)
		expect(find(bar({ showSettings: true, settingsLabel: 'Dashboard settings' }), 'settings').text()).toBe('Dashboard settings')
		const embedded = bar({ showDraft: false })
		for (const id of ['draft', 'cancel', 'save']) {
			expect(find(embedded, id).exists()).toBe(false)
		}
		expect(find(embedded, 'add-widget').exists()).toBe(true)
	})

	it('disables undo and redo without history', () => {
		const wrapper = bar({ undoable: true })
		expect(find(wrapper, 'undo').attributes('disabled')).toBeDefined()
		expect(find(wrapper, 'redo').attributes('disabled')).toBeDefined()
	})

	it('hands its dock to the host and takes it back', () => {
		const docks = []
		const wrapper = bar({ onDock: (element) => docks.push(element) })
		expect(docks[0].classList.contains('cn-page-edit-bar__dock')).toBe(true)
		wrapper.unmount()
		expect(docks[1]).toBe(null)
	})
})
