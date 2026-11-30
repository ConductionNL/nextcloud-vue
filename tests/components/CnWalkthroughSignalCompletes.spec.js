/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A tour that ends without the Next button still emits `complete`, so the
 * host records it as finished: a click-target last step, and an optional
 * last step whose target is absent.
 */
const { mount } = require('@vue/test-utils')
const CnWalkthrough = require('../../src/components/CnWalkthrough/CnWalkthrough.vue').default
const { __resetWalkthroughCacheForTests } = require('../../src/composables/useWalkthrough.js')

function manifest(steps) {
	return { version: '1.0.0', walkthrough: { enabled: true, version: 1, tours: [{ id: 'getting-started', trigger: 'first-visit', steps }] } }
}

describe('CnWalkthrough: a tour that ends without Next', () => {
	beforeEach(() => {
		__resetWalkthroughCacheForTests()
		document.body.innerHTML = ''
	})

	it('emits complete when a click on the last step ends the tour', async () => {
		document.body.innerHTML = '<button data-walkthrough-id="edit">Edit</button>'
		const steps = [{
			id: 'edit',
			placement: 'bottom',
			title: 'Edit',
			target: { kind: 'element', ref: 'edit' },
			advanceOn: { type: 'click-target' },
		}]
		const w = mount(CnWalkthrough, { propsData: { appId: 'signal-click', manifest: manifest(steps) } })
		await w.vm.$nextTick()
		w.vm.locateTarget()
		document.querySelector('[data-walkthrough-id="edit"]').click()

		expect(w.emitted('complete')).toHaveLength(1)
		expect(w.vm.wt.running.value).toBe(false)
	})

	it('emits complete when the last step is optional and its target is absent', async () => {
		document.body.innerHTML = '<div data-walkthrough-id="list">List</div>'
		const steps = [
			{ id: 'list', placement: 'bottom', title: 'List', target: { kind: 'element', ref: 'list' }, advanceOn: { type: 'manual' } },
			{ id: 'edit', placement: 'bottom', title: 'Edit', optional: true, target: { kind: 'element', ref: 'edit' }, advanceOn: { type: 'manual' } },
		]
		const w = mount(CnWalkthrough, { propsData: { appId: 'signal-optional', manifest: manifest(steps) } })
		await w.vm.$nextTick()
		w.vm.advance()
		await w.vm.$nextTick()
		w.vm.locateTarget()

		expect(w.emitted('complete')).toHaveLength(1)
		expect(w.vm.wt.running.value).toBe(false)
	})

	it('does not emit complete when a signal advances a step that is not the last', async () => {
		document.body.innerHTML = '<button data-walkthrough-id="open">Open</button><div data-walkthrough-id="list">List</div>'
		const steps = [
			{ id: 'open', placement: 'bottom', title: 'Open', target: { kind: 'element', ref: 'open' }, advanceOn: { type: 'click-target' } },
			{ id: 'list', placement: 'bottom', title: 'List', target: { kind: 'element', ref: 'list' }, advanceOn: { type: 'manual' } },
		]
		const w = mount(CnWalkthrough, { propsData: { appId: 'signal-middle', manifest: manifest(steps) } })
		await w.vm.$nextTick()
		w.vm.locateTarget()
		document.querySelector('[data-walkthrough-id="open"]').click()

		expect(w.emitted('complete')).toBeUndefined()
		expect(w.vm.wt.running.value).toBe(true)
	})
})
