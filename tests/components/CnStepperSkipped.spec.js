/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A step marked `skipped` (CnFormPage: every field hidden by its
 * conditions, REQ-MFL-6) is not drawn as a completed step.
 */
import { mount } from '@vue/test-utils'
import CnStepper from '../../src/components/CnStepper/CnStepper.vue'

const steps = [
	{ id: 'person', label: 'Person' },
	{ id: 'company', label: 'Company details', skipped: true },
	{ id: 'review', label: 'Review' },
]

describe.each(['board', 'nextcloud'])('CnStepper skipped steps (%s look)', (look) => {
	it('draws a skipped step before the current one without a check or completed text', () => {
		const w = mount(CnStepper, { props: { steps, currentIndex: 2, look } })
		const item = w.find('[data-step-id="company"]')
		expect(item.classes()).toContain('cn-stepper__item--skipped')
		expect(item.classes()).not.toContain('cn-stepper__item--done')
		expect(item.find('.cn-stepper__dot').text()).toBe('2')
		expect(item.find('.cn-stepper__sr').text()).toContain('Skipped')
		expect(w.find('[data-step-id="person"]').classes()).toContain('cn-stepper__item--done')
	})

	it('never makes a skipped step a button', () => {
		const w = mount(CnStepper, { props: { steps, currentIndex: 2, look, allowJumpBack: true } })
		expect(w.find('[data-step-id="company"] button').exists()).toBe(false)
		expect(w.find('[data-step-id="person"] button').exists()).toBe(true)
	})

	it('draws a skipped step that is current as current', () => {
		const w = mount(CnStepper, { props: { steps, currentIndex: 1, look } })
		const item = w.find('[data-step-id="company"]')
		expect(item.classes()).toContain('cn-stepper__item--current')
		expect(item.classes()).not.toContain('cn-stepper__item--skipped')
	})
})
