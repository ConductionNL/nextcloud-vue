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
})
