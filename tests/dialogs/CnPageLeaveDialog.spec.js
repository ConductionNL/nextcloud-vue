/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnPageLeaveDialog: Save changes? (board LpEdit).
 */

import { mount } from '@vue/test-utils'
import CnPageLeaveDialog from '../../src/dialogs/CnPageLeaveDialog.vue'

describe('CnPageLeaveDialog', () => {
	it('counts the unsaved changes and answers each choice', async () => {
		const wrapper = mount(CnPageLeaveDialog, { props: { open: true, changes: 3 } })
		expect(wrapper.find('[data-testid="cn-page-leave-sentence"]').text()).toBe('You have 3 changes that are not saved yet.')
		await wrapper.find('[data-testid="cn-page-leave-discard"]').trigger('click')
		await wrapper.find('[data-testid="cn-page-leave-keep"]').trigger('click')
		await wrapper.find('[data-testid="cn-page-leave-save"]').trigger('click')
		expect(wrapper.emitted('choose').map((args) => args[0])).toEqual(['discard', 'keep', 'save'])
	})

	it('has a sentence without a count', () => {
		const wrapper = mount(CnPageLeaveDialog, { props: { open: true } })
		expect(wrapper.find('[data-testid="cn-page-leave-sentence"]').text()).toBe('You have changes that are not saved yet.')
	})

	it('asks Discard changes? on cancel, without Save', async () => {
		const wrapper = mount(CnPageLeaveDialog, { props: { open: true, mode: 'cancel', changes: 1, note: 'This cannot be undone.' } })
		expect(wrapper.find('[data-testid="cn-page-leave-save"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-page-leave-discard"]').text()).toBe('Discard')
		expect(wrapper.find('[data-testid="cn-page-leave-discard"]').classes()).toContain('cn-dialog__danger-outline')
		expect(wrapper.find('[data-testid="cn-page-leave-note"]').text()).toBe('This cannot be undone.')
		expect(wrapper.html()).toContain('Discard changes?')
		await wrapper.find('[data-testid="cn-page-leave-discard"]').trigger('click')
		await wrapper.find('[data-testid="cn-page-leave-keep"]').trigger('click')
		expect(wrapper.emitted('choose').map((args) => args[0])).toEqual(['discard', 'keep'])
	})

	it('draws no note line without a note', () => {
		const wrapper = mount(CnPageLeaveDialog, { props: { open: true } })
		expect(wrapper.find('[data-testid="cn-page-leave-note"]').exists()).toBe(false)
	})
})
