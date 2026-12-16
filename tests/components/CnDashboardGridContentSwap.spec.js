/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A size-to-content cell whose widget swaps its root element (a loading
 * wrapper replaced by the loaded one) keeps being re-fitted: the content
 * observer follows the new element instead of watching the detached one.
 * Live, dossiq's "Today first" banner kept the 58 px of its loading wrapper
 * and was clipped to 78 px while its content was 133 px.
 */
import { shallowMount } from '@vue/test-utils'
import CnDashboardGrid from '../../src/components/CnDashboardGrid/CnDashboardGrid.vue'

describe('CnDashboardGrid — a fit cell whose content element is replaced', () => {
	let observed
	let unobserved
	let RealResizeObserver

	beforeEach(() => {
		observed = []
		unobserved = []
		RealResizeObserver = globalThis.ResizeObserver
		globalThis.ResizeObserver = class {
			observe(el) { observed.push(el) }
			unobserve(el) { unobserved.push(el) }
			disconnect() {}
		}
	})

	afterEach(() => {
		globalThis.ResizeObserver = RealResizeObserver
	})

	it('observes the new child and lets go of the old one', async () => {
		const wrapper = shallowMount(CnDashboardGrid, {
			propsData: { layout: [{ id: '1', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 1, sizeToContent: true }] },
			attachTo: document.body,
		})
		const content = wrapper.find('.grid-stack-item-content').element
		content.replaceChildren()
		const loading = document.createElement('div')
		content.appendChild(loading)

		wrapper.vm.observeContentSizes()
		expect(observed).toContain(loading)

		const loaded = document.createElement('div')
		content.replaceChildren(loaded)
		// MutationObserver callbacks run as a microtask.
		await Promise.resolve()

		expect(observed).toContain(loaded)
		expect(unobserved).toContain(loading)

		wrapper.vm.disconnectContentObserver()
		expect(wrapper.vm.contentSwapObserver).toBeNull()
		wrapper.unmount()
	})
})
