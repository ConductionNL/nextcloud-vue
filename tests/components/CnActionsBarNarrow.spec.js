// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/**
 * At phone width (640px window or less) CnActionsBar folds every action into
 * its one Actions menu: the inline count it was given drops to 0, and comes
 * back when the window widens. The board look's index sidebar covers the list
 * below 512px instead of keeping its 360px.
 *
 * @spec openspec/changes/layout-phone-width/specs/phone-width-layout/spec.md#requirement-the-index-pages-controls-fit-a-phone
 */

import { mount } from '@vue/test-utils'
import fs from 'fs'
import path from 'path'
import CnActionsBar from '../../src/components/CnActionsBar/CnActionsBar.vue'

let listeners
let matches

beforeEach(() => {
	listeners = []
	matches = false
	window.matchMedia = jest.fn((q) => ({
		media: q,
		get matches() { return matches },
		addEventListener: (type, fn) => listeners.push(fn),
		removeEventListener: (type, fn) => { listeners = listeners.filter((l) => l !== fn) },
	}))
})

afterEach(() => {
	delete window.matchMedia
})

/**
 * @return {object} The wrapper, with NcActions stubbed to expose its `inline` prop.
 */
function mountBar() {
	return mount(CnActionsBar, {
		propsData: { selectedIds: [], objectCount: 0, inlineActionCount: 2 },
		stubs: {
			NcActions: { template: '<div class="nc-actions-stub" :data-inline="inline"><slot /></div>', props: ['inline'] },
		},
	})
}

describe('CnActionsBar at phone width', () => {
	it('keeps its inline actions on a wide window', () => {
		const w = mountBar()
		expect(w.find('.nc-actions-stub').attributes('data-inline')).toBe('2')
		expect(window.matchMedia).toHaveBeenCalledWith('(max-width: 640px)')
	})

	it('folds them into the menu on a phone and brings them back when the window widens', async () => {
		matches = true
		const w = mountBar()
		await w.vm.$nextTick()
		expect(w.find('.nc-actions-stub').attributes('data-inline')).toBe('0')
		listeners.forEach((fn) => fn({ matches: false }))
		await w.vm.$nextTick()
		expect(w.find('.nc-actions-stub').attributes('data-inline')).toBe('2')
	})

	it('stops listening when it goes away', () => {
		const w = mountBar()
		expect(listeners).toHaveLength(1)
		w.unmount()
		expect(listeners).toHaveLength(0)
	})

	it('lets the board index sidebar cover the list below 512px', () => {
		const css = fs.readFileSync(path.resolve(__dirname, '../../src/css/look-board-index.css'), 'utf8')
		expect(css).toMatch(/@media \(max-width: 512px\) \{\s*\.cn-look-board:has\(\.cn-index-page\) > \.app-sidebar \{\s*--app-sidebar-width: 100vw;/)
	})
})
