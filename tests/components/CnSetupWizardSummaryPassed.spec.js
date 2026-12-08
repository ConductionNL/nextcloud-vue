/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The setup summary counts a choice step the reader passed with Next as done,
 * as the step bar does (#2805); setup cards show their whole description (#2806).
 */
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	generateUrl: jest.fn((path) => `/index.php${path}`),
}))

const { shallowMount, mount } = require('@vue/test-utils')
const CnSetupWizard = require('../../src/components/CnSetupWizard/CnSetupWizard.vue').default
const CnCard = require('../../src/components/CnCard/CnCard.vue').default

const steps = [
	{ id: 'welcome', type: 'info', title: 'Hi' },
	{ id: 'theme', type: 'choice', configKey: 'theme', options: [{ value: 'a', label: 'A' }] },
	{ id: 'done', type: 'summary', title: 'Summary' },
]

describe('CnSetupWizard summary of a passed choice step (#2805)', () => {
	it('is not done before the reader passed it, and done with "Not set" after Next', async () => {
		const w = shallowMount(CnSetupWizard, { propsData: { appId: 'procest', steps } })
		const item = () => w.vm.summaryItems.find((i) => i.id === 'theme')
		expect(item().done).toBe(false)
		w.vm.onStepChange({ stepId: 'done', stepIndex: 2, direction: 'next' })
		expect(item().done).toBe(true)
		expect(item().value).toBe('Not set')
	})

	it('does not count a step left with Back', () => {
		const w = shallowMount(CnSetupWizard, { propsData: { appId: 'procest', steps } })
		w.vm.onStepChange({ stepId: 'welcome', stepIndex: 0, direction: 'back' })
		expect(w.vm.summaryItems.find((i) => i.id === 'theme').done).toBe(false)
	})
})

describe('CnCard descriptionLines 0 (#2806)', () => {
	it('clamps by default and shows the whole description at 0', () => {
		const clamped = mount(CnCard, { props: { title: 'T', description: 'Long text' } })
		expect(clamped.find('.cn-card__description').attributes('style')).toContain('line-clamp')
		const whole = mount(CnCard, { props: { title: 'T', description: 'Long text', descriptionLines: 0 } })
		const style = whole.find('.cn-card__description').attributes('style') || ''
		expect(style).not.toContain('line-clamp')
		expect(style).toContain('overflow: visible')
	})
})
