/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Teleported overlays follow the board look through a flag on `<html>`
 * instead of a `body:has()` rule, which restyled the whole page on every
 * DOM insert.
 *
 * @spec openspec/changes/board-overlay-flag/specs/library-stylesheet/spec.md#requirement-teleported-overlays-follow-the-board-look-without-a-body-has-rule
 */
import { readFileSync } from 'fs'
import { resolve } from 'path'
import { BOARD_OVERLAY_FLAG, syncBoardOverlayFlag, watchBoardOverlays } from '../../src/utils/boardLookStyle.js'

const flagged = () => document.documentElement.hasAttribute(BOARD_OVERLAY_FLAG)
const settle = () => new Promise((done) => setTimeout(done, 0))
function surface(look) {
	const el = document.createElement('div')
	el.className = look
	document.body.appendChild(el)
	return el
}

describe('board overlay flag', () => {
	afterEach(() => {
		document.body.innerHTML = ''
		document.documentElement.removeAttribute(BOARD_OVERLAY_FLAG)
	})

	test('set while a board-look surface is on the page and no Nextcloud-look one is', () => {
		expect(syncBoardOverlayFlag(document)).toBe(false)
		const board = surface('cn-look-board')
		expect(syncBoardOverlayFlag(document)).toBe(true)
		expect(flagged()).toBe(true)
		const nextcloud = surface('cn-look-nextcloud')
		expect(syncBoardOverlayFlag(document)).toBe(false)
		expect(flagged()).toBe(false)
		nextcloud.remove()
		board.remove()
		expect(syncBoardOverlayFlag(document)).toBe(false)
	})

	test('follows surfaces that mount, unmount and change look', async () => {
		watchBoardOverlays(document)
		expect(watchBoardOverlays(document)).toBe(false)
		const board = surface('cn-app-root cn-look-board')
		await settle()
		expect(flagged()).toBe(true)
		board.className = 'cn-app-root'
		await settle()
		expect(flagged()).toBe(false)
		board.className = 'cn-app-root cn-look-board'
		await settle()
		expect(flagged()).toBe(true)
		const page = surface('cn-look-nextcloud')
		await settle()
		expect(flagged()).toBe(false)
		page.remove()
		await settle()
		expect(flagged()).toBe(true)
	})

	test('no library stylesheet anchors a rule on a body that is a :has() subject', () => {
		for (const file of ['look-board.css', 'dialog.css']) {
			const css = readFileSync(resolve(__dirname, '../../src/css', file), 'utf8')
			expect(css).not.toMatch(/(^|[\s,}])body:has\(/)
		}
	})
})
