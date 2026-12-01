/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The coachmark goes on a side of its target with room for it, measured
 * against the real viewport even when a parent (Nextcloud's content area with
 * its backdrop filter) moves the overlay's origin, and it never sits on its
 * own anchor when another side fits. Its buttons stay inside the card.
 *
 * @spec openspec/changes/cn-walkthrough-engine/specs/cn-walkthrough/spec.md
 */
const fs = require('fs')
const path = require('path')
const CnWalkthrough = require('../../src/components/CnWalkthrough/CnWalkthrough.vue').default

const source = fs.readFileSync(path.join(__dirname, '../../src/components/CnWalkthrough/CnWalkthrough.vue'), 'utf8')

function place({ rect, card = { w: 360, h: 260 }, host = { top: 0, left: 0 }, placement = 'bottom', vw = 1280, vh = 800 }) {
	Object.defineProperty(window, 'innerWidth', { configurable: true, value: vw })
	Object.defineProperty(window, 'innerHeight', { configurable: true, value: vh })
	const ctx = {
		$refs: { card: { offsetWidth: card.w, offsetHeight: card.h } },
		rect,
		_hostOffset: host,
		step: { placement },
		focusCard: jest.fn(),
		cardPlacement: null,
		cardPos: null,
	}
	CnWalkthrough.methods.placeCard.call(ctx)
	return ctx
}

const overlaps = (ctx, rect, card = { w: 360, h: 260 }) => ctx.cardPos.top < rect.top + rect.height && ctx.cardPos.top + card.h > rect.top

describe('CnWalkthrough coachmark placement', () => {
	it('places the card under a tab bar that has room below it', () => {
		const rect = { top: 141, left: 293, width: 1000, height: 64 }
		const ctx = place({ rect, host: { top: 68, left: 0 } })
		expect(ctx.cardPlacement).toBe('bottom')
		expect(ctx.cardPos.top).toBe(141 + 64 + 12)
		expect(overlaps(ctx, rect)).toBe(false)
	})

	it('flips above when the room below runs out in the real viewport, not the overlay', () => {
		// Overlay starts 68px down; the tab bar sits 420px down the overlay, so
		// below it there are 800 - 68 - 420 - 64 = 248px, too little for 260.
		const rect = { top: 420, left: 293, width: 1000, height: 64 }
		const ctx = place({ rect, host: { top: 68, left: 0 } })
		expect(ctx.cardPlacement).toBe('top')
		expect(ctx.cardPos.top).toBe(420 - 12 - 260)
		expect(overlaps(ctx, rect)).toBe(false)
	})

	it('takes the side with the most room when neither fits', () => {
		const rect = { top: 150, left: 0, width: 1000, height: 300 }
		const ctx = place({ rect, vh: 600 })
		expect(ctx.cardPlacement).toBe('bottom')
		expect(ctx.cardPos.top + 260).toBeLessThanOrEqual(600 - 12)
	})

	it('moves a side placement under the target when the side has no room', () => {
		const rect = { top: 100, left: 900, width: 360, height: 40 }
		const ctx = place({ rect, placement: 'right' })
		expect(ctx.cardPlacement).toBe('left')
		const narrow = place({ rect: { top: 100, left: 100, width: 1100, height: 40 }, placement: 'right' })
		expect(narrow.cardPlacement).toBe('bottom')
	})

	it('keeps the card inside the viewport horizontally', () => {
		const ctx = place({ rect: { top: 100, left: 1200, width: 60, height: 40 } })
		expect(ctx.cardPos.left + 360).toBeLessThanOrEqual(1280 - 12)
	})

	it('wraps the buttons inside the card instead of letting them stick out', () => {
		expect(source).toMatch(/\.cn-walkthrough__actions \{[^}]*flex-wrap: wrap;/)
		expect(source).toMatch(/\.cn-walkthrough__card \{[^}]*box-sizing: border-box;[^}]*max-height: calc\(100vh - 24px\);[^}]*overflow-y: auto;/)
		expect(source).toMatch(/\.cn-walkthrough--board \.cn-walkthrough__card \{[^}]*width: 360px;/)
	})
})

describe('CnWalkthrough coachmark beside an anchor', () => {
	it('sets a right card beside the anchor\'s right edge, at the target\'s top', () => {
		Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 })
		Object.defineProperty(window, 'innerHeight', { configurable: true, value: 760 })
		const ctx = {
			$refs: { card: { offsetWidth: 340, offsetHeight: 330 } },
			rect: { top: 186, left: 345, width: 180, height: 84 },
			anchorRect: { top: 70, left: 161, width: 718, height: 437 },
			_hostOffset: { top: 0, left: 0 },
			step: { placement: 'right' },
			focusCard: jest.fn(),
			cardPlacement: null,
			cardPos: null,
		}
		CnWalkthrough.methods.placeCard.call(ctx)
		expect(ctx.cardPlacement).toBe('right')
		expect(ctx.cardPos).toEqual({ top: 186, left: 161 + 718 + 12 })
	})

	it('places beside the target when the step has no anchor', () => {
		const ctx = place({ rect: { top: 186, left: 345, width: 180, height: 84 }, placement: 'right', vw: 1440, vh: 760, card: { w: 340, h: 330 } })
		expect(ctx.cardPos.left).toBe(345 + 180 + 12)
	})
})
