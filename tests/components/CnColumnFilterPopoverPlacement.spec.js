/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The header filter panel stays inside the window: under a header low on the
 * page it opens above, and its height is capped to the room it has, so Apply
 * is always reachable (seen on pipelinq Tasks at 1280x720).
 */
import { mount } from '@vue/test-utils'
import CnColumnFilterPopover from '../../src/components/CnDataTable/CnColumnFilterPopover.vue'
import { columnFilterDef } from '../../src/utils/columnFilters.js'

const def = columnFilterDef({ key: 'title', label: 'Title' }, { properties: { title: { type: 'string' } } })

/**
 * @param {object} anchorRect The filter button's rect.
 * @return {object} The panel's inline style.
 */
function styleFor(anchorRect) {
	const w = mount(CnColumnFilterPopover, { props: { def, state: {}, label: 'Title', anchorRect, teleport: true }, attachTo: document.body })
	const style = w.vm.panelStyle
	w.unmount()
	return style
}

describe('CnColumnFilterPopover placement', () => {
	beforeEach(() => {
		window.innerWidth = 1280
		window.innerHeight = 720
	})

	it('opens below a header near the top, capped to 60% of the window', () => {
		const s = styleFor({ top: 100, bottom: 132, left: 300, right: 330 })
		expect(s.top).toBe('136px')
		expect(s.bottom).toBeUndefined()
		expect(s.maxHeight).toBe('432px')
	})

	it('caps the height to the room below the header', () => {
		const s = styleFor({ top: 360, bottom: 392, left: 300, right: 330 })
		expect(s.top).toBe('396px')
		expect(s.maxHeight).toBe('316px')
	})

	it('flips above a header low on the page', () => {
		const s = styleFor({ top: 560, bottom: 592, left: 300, right: 330 })
		expect(s.top).toBeUndefined()
		expect(s.bottom).toBe('164px')
		expect(s.maxHeight).toBe('432px')
	})

	it('keeps a usable height in a very short window', () => {
		window.innerHeight = 200
		const s = styleFor({ top: 80, bottom: 112, left: 300, right: 330 })
		expect(s.maxHeight).toBe('160px')
	})
})
