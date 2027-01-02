/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

import { routeSection, scrollToSection, sectionElement } from '../pageSection.js'

describe('routeSection', () => {
	it('reads a valid section id from the query', () => {
		expect(routeSection({ query: { section: 'pub-tables' } })).toBe('pub-tables')
	})

	it('ignores a missing or invalid section', () => {
		expect(routeSection(null)).toBe('')
		expect(routeSection({ query: {} })).toBe('')
		expect(routeSection({ query: { section: 'Pub Tables' } })).toBe('')
		expect(routeSection({ query: { section: '"]{}' } })).toBe('')
		expect(routeSection({ query: { section: ['pub-tables'] } })).toBe('')
	})
})

describe('sectionElement', () => {
	const page = () => {
		const root = document.createElement('div')
		root.innerHTML = '<div gs-id="15" class="cell"></div><div data-testid="cn-detail-page-band-pub-files"></div>'
		return root
	}
	const layout = [{ id: '5', widgetId: 'pub-files' }, { id: 15, widgetId: 'pub-tables' }]

	it('finds a grid widget through its layout entry', () => {
		expect(sectionElement(page(), 'pub-tables', layout).getAttribute('gs-id')).toBe('15')
	})

	it('falls back to a band widget', () => {
		expect(sectionElement(page(), 'pub-files', layout).getAttribute('data-testid')).toBe('cn-detail-page-band-pub-files')
	})

	it('answers null for a widget that is not on the page', () => {
		expect(sectionElement(page(), 'pub-photos', layout)).toBeNull()
		expect(sectionElement(null, 'pub-tables', layout)).toBeNull()
		expect(sectionElement(page(), '', layout)).toBeNull()
	})
})

describe('scrollToSection', () => {
	const now = (callback) => callback()

	it('scrolls once the element appears', async () => {
		const element = { scrollIntoView: jest.fn() }
		let looks = 0
		const found = await scrollToSection(() => (++looks >= 3 ? element : null), { wait: now })
		expect(found).toBe(true)
		expect(looks).toBe(3)
		expect(element.scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'smooth' })
	})

	it('gives up after the last try', async () => {
		let looks = 0
		const found = await scrollToSection(() => {
			looks++
			return null
		}, { tries: 4, wait: now })
		expect(found).toBe(false)
		expect(looks).toBe(4)
	})

	it('jumps instead of animating when the reader asked for reduced motion', async () => {
		const original = window.matchMedia
		window.matchMedia = jest.fn(() => ({ matches: true }))
		const element = { scrollIntoView: jest.fn() }
		try {
			await scrollToSection(() => element, { wait: now })
		} finally {
			window.matchMedia = original
		}
		expect(element.scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'auto' })
	})

	it('stops looking and clears its timer when cancelled', async () => {
		const clear = jest.fn()
		let looks = 0
		const wait = jest.fn(() => 'timer-1')
		const look = scrollToSection(() => {
			looks++
			return null
		}, { tries: 5, wait, clear })
		expect(looks).toBe(1)
		look.cancel()
		expect(clear).toHaveBeenCalledWith('timer-1')
		expect(await look).toBe(false)
		wait.mock.calls[0][0]()
		expect(looks).toBe(1)
	})
})
