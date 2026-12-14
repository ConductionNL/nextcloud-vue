/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Teleported overlays follow the board look through a flag on `<html>`
 * instead of a `body:has()` rule, which restyled the whole page on every
 * DOM insert.
 *
 * @spec openspec/specs/library-stylesheet/spec.md#requirement-teleported-overlays-follow-the-board-look-without-a-body-has-rule
 */
import { readFileSync } from 'fs'
import { resolve } from 'path'
import { BOARD_OVERLAY_FLAG, syncBoardOverlayFlag, touchesLookSurface, watchBoardOverlays } from '../../src/utils/boardLookStyle.js'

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

describe('the overlay flag is checked again only when a look surface changes', () => {
	const records = (...list) => list

	test('other inserts and class changes do not count', () => {
		const row = document.createElement('tr')
		row.innerHTML = '<td class="cell">x</td>'
		expect(touchesLookSurface(records({ type: 'childList', addedNodes: [row, document.createTextNode('t')], removedNodes: [] }))).toBe(false)
		expect(touchesLookSurface(records({ type: 'attributes', target: row, oldValue: 'cn-row' }))).toBe(false)
		expect(touchesLookSurface([])).toBe(false)
	})

	test('a surface added, removed, held in a subtree, or reclassed counts', () => {
		const board = document.createElement('div')
		board.className = 'cn-app-root cn-look-board'
		const wrapper = document.createElement('section')
		wrapper.innerHTML = '<div class="cn-look-nextcloud"></div>'
		const plain = document.createElement('div')
		plain.className = 'cn-app-root'
		expect(touchesLookSurface(records({ type: 'childList', addedNodes: [board], removedNodes: [] }))).toBe(true)
		expect(touchesLookSurface(records({ type: 'childList', addedNodes: [], removedNodes: [wrapper] }))).toBe(true)
		expect(touchesLookSurface(records({ type: 'attributes', target: plain, oldValue: 'cn-app-root cn-look-board' }))).toBe(true)
		expect(touchesLookSurface(records({ type: 'attributes', target: board, oldValue: 'cn-app-root' }))).toBe(true)
		expect(touchesLookSurface(records({ type: 'attributes', target: plain, oldValue: 'cn-look-boarded' }))).toBe(false)
	})

	test('the watcher does not query the document for unrelated inserts', async () => {
		const board = surface('cn-look-board')
		watchBoardOverlays(document)
		await settle()
		expect(flagged()).toBe(true)
		const spy = jest.spyOn(document, 'querySelector')
		const rows = document.createElement('table')
		rows.innerHTML = '<tr><td>1</td></tr><tr><td>2</td></tr>'
		board.appendChild(rows)
		await settle()
		expect(spy).not.toHaveBeenCalled()
		expect(flagged()).toBe(true)
		spy.mockRestore()
	})
})
