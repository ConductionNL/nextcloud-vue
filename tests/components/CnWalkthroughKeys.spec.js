/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * A step's keyboard line: `keys` parts drawn as key caps and text, in order,
 * each through the translate function (board TqTourCard).
 */

const { mount } = require('@vue/test-utils')
const CnWalkthrough = require('../../src/components/CnWalkthrough/CnWalkthrough.vue').default
const { __resetWalkthroughCacheForTests } = require('../../src/composables/useWalkthrough.js')

function factory(keys, translate = null) {
	const steps = [{ id: 'open', sinceVersion: '1.0.0', placement: 'center', title: 'Open', body: 'Body', keys, target: { kind: 'page', ref: 'X' }, advanceOn: { type: 'manual' } }]
	return mount(CnWalkthrough, {
		propsData: {
			appId: 'kk',
			look: 'board',
			translate,
			manifest: { version: '1.0.0', walkthrough: { enabled: true, version: 1, tours: [{ id: 't', trigger: 'first-visit', steps }] } },
		},
	})
}

describe('CnWalkthrough keyboard line', () => {
	beforeEach(() => __resetWalkthroughCacheForTests())

	it('draws keys as key caps and the text between them, in order', async () => {
		const w = factory([{ key: 'Enter' }, { text: 'opens the menu,' }, { key: 'Escape' }, { text: 'closes it' }])
		await w.vm.$nextTick()
		const line = w.find('[data-testid="cn-walkthrough-keys"]')
		expect(line.exists()).toBe(true)
		const caps = line.findAll('kbd')
		expect([caps.length, caps.at(0).text(), caps.at(1).text()]).toEqual([2, 'Enter', 'Escape'])
		expect(line.element.textContent.replace(/\s+/g, ' ').trim()).toBe('Enter opens the menu, Escape closes it')
	})

	it('translates each part and draws nothing without keys', async () => {
		const w = factory([{ key: 'Arrow up' }, { text: 'moves up' }], (s) => ({ 'Arrow up': 'Pijl omhoog', 'moves up': 'gaat omhoog' }[s] || s))
		await w.vm.$nextTick()
		expect(w.find('[data-testid="cn-walkthrough-keys"]').element.textContent.replace(/\s+/g, ' ').trim()).toBe('Pijl omhoog gaat omhoog')
		__resetWalkthroughCacheForTests()
		const none = factory(undefined)
		await none.vm.$nextTick()
		expect(none.find('[data-testid="cn-walkthrough-keys"]').exists()).toBe(false)
	})
})
