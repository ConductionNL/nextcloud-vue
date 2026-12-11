/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * No board-look rule takes the board root itself as its :has() subject
 * (`.cn-look-board:has(...)`). Such a rule makes the browser re-check :has()
 * on the root and its ancestors on every DOM change inside the app: ~40 ms of
 * style recalculation per dashboard load (PERF-HANDOFF, board-look root :has).
 * A rule that depends on the navigation or the page reaches the root's
 * children through a sibling combinator instead.
 *
 * @spec openspec/specs/app-look/spec.md#requirement-page-content-takes-the-board-frame
 */
const fs = require('fs')
const path = require('path')

const dir = path.join(__dirname, '../../src/css')
const sheets = fs.readdirSync(dir).filter((f) => /^look-board.*\.css$/.test(f))

describe('board look: no :has() on the board root', () => {
	it.each(sheets)('%s has no .cn-look-board:has( selector', (file) => {
		const css = fs.readFileSync(path.join(dir, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
		expect(css).not.toMatch(/\.cn-look-board:has\(/)
	})

	it('keeps the closed-navigation header inset on the content beside the navigation', () => {
		const css = fs.readFileSync(path.join(dir, 'look-board.css'), 'utf8')
		expect(css).toMatch(/\.cn-look-board \.app-navigation--closed ~ \.app-content \.cn-dashboard-page:not\(\.cn-look-nextcloud \*\) \.cn-dashboard-page__header/)
	})
})
