/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A detail page answers its tabs' leave guard with the shared confirm dialog.
 *
 * @spec openspec/changes/page-shell-custom-widget/specs/page-shell/spec.md#requirement-a-dirty-component-is-guarded-on-leave
 */
import { mount } from '@vue/test-utils'
import CnDetailPage from '../../src/components/CnDetailPage/CnDetailPage.vue'
import { leaveGuardMixin } from '../../src/mixins/leaveGuard.js'

describe('leaveGuardMixin', () => {
	const Page = {
		mixins: [leaveGuardMixin],
		template: '<div />',
	}

	it('stays closed until a leave is asked, then resolves with the answer', async () => {
		const w = mount(Page)
		expect(w.vm.leaveConfirmOpen).toBe(false)

		const answer = w.vm.confirmLeave()
		expect(w.vm.leaveConfirmOpen).toBe(true)
		w.vm.answerLeave(true)

		await expect(answer).resolves.toBe(true)
		expect(w.vm.leaveConfirmOpen).toBe(false)
	})

	it('shares one question between two asks', async () => {
		const w = mount(Page)

		const first = w.vm.confirmLeave()
		const second = w.vm.confirmLeave()
		w.vm.answerLeave(false)

		expect(second).toBe(first)
		await expect(first).resolves.toBe(false)
	})
})

describe('CnDetailPage leave guard', () => {
	it('uses the leave guard mixin, so its tabs can ask before a dirty tab is left', () => {
		expect(CnDetailPage.mixins).toContain(leaveGuardMixin)
		expect(CnDetailPage.components.CnLeaveConfirmDialog).toBeDefined()
	})
})
