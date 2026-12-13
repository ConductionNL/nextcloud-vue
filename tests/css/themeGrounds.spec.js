/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * A dark theme dims with black and warns on a dark ground (dossiq#5294,
 * #5356); the light theme keeps the board's text-at-45% backdrop and its
 * #fff4de warning ground.
 *
 * @spec openspec/specs/board-modal-backdrop/spec.md#requirement-a-dark-theme-shades-and-warns-on-dark-grounds
 */

import fs from 'fs'
import path from 'path'

const css = fs.readFileSync(path.resolve(__dirname, '../../src/css/theme-grounds.css'), 'utf8')
const index = fs.readFileSync(path.resolve(__dirname, '../../src/css/index.css'), 'utf8')

/**
 * The declarations of the first rule whose selector list contains `selector`.
 *
 * @param {string} selector The selector to find.
 * @param {string} [from] The text to search.
 * @return {string} The rule body.
 */
function ruleOf(selector, from = css) {
	const at = from.indexOf(selector)
	expect(at).toBeGreaterThan(-1)
	const open = from.indexOf('{', at)
	return from.slice(open, from.indexOf('}', open))
}

describe('theme grounds', () => {
	it('is part of the library stylesheet', () => {
		expect(index).toContain("@import './theme-grounds.css';")
	})

	it('keeps the board values in the light theme', () => {
		const light = ruleOf('body {')
		expect(light).toContain('--cn-backdrop-ink: var(--color-main-text);')
		expect(light).toContain('--cn-warning-ground: var(--color-warning-light, #fff4de);')
	})

	it('dims with black and tints the warning from the theme in a dark theme', () => {
		for (const selector of ['body[data-theme-dark]', 'body[data-themes*="default"]']) {
			const dark = ruleOf(selector)
			expect(dark).toContain('--cn-backdrop-ink: #000;')
			expect(dark).toContain('color-mix(in srgb, var(--color-warning) 20%, var(--color-main-background))')
		}
		expect(css).toMatch(/@media \(prefers-color-scheme: dark\)\s*{\s*body\[data-themes\*="default"\]/)
	})

	it('is read by the backdrop and every fixed light warning ground', () => {
		const dialog = fs.readFileSync(path.resolve(__dirname, '../../src/css/dialog.css'), 'utf8')
		expect(dialog).not.toMatch(/var\(--color-main-text\) 45%, transparent/)
		const sources = ['src/css/dialog.css', 'src/components/CnLinkCardsPage/CnLinkCardsPage.vue', 'src/components/CnNoticeWidget/CnNoticeWidget.vue', 'src/components/CnGraphCanvas/CnGraphCanvas.vue', 'src/components/CnShareList/CnShareList.vue']
		for (const file of sources) {
			const text = fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8')
			expect(text.replace(/var\(--cn-warning-ground, var\(--color-warning-light, #fff4de\)\)/g, '')).not.toContain('var(--color-warning-light, #fff4de)')
		}
	})

	it('is read by the board notice ground the side, facts and record-list notices share', () => {
		// dossiq#5356: --cn-board-notice-bg fell back to a fixed #fff4de under the theme's light warning text.
		const detail = fs.readFileSync(path.resolve(__dirname, '../../src/css/look-board-detail.css'), 'utf8')
		expect(detail).toContain('--cn-board-notice-bg: var(--nl-color-orange-light, var(--cn-warning-ground, #fff4de));')
		expect(detail).not.toContain('--cn-board-notice-bg: var(--nl-color-orange-light, #fff4de);')
	})
})

describe('board shadows in a dark theme', () => {
	// dossiq#5307: shadows built from the text colour glowed white in the dark theme.
	it('builds the dialog, actions menu and search dropdown shadows from the backdrop ink', () => {
		const dialog = fs.readFileSync(path.resolve(__dirname, '../../src/css/dialog.css'), 'utf8')
		const board = fs.readFileSync(path.resolve(__dirname, '../../src/css/look-board.css'), 'utf8')
		expect(dialog).toContain('box-shadow: 0 12px 40px color-mix(in srgb, var(--cn-backdrop-ink, var(--color-main-text)) 28%, transparent) !important;')
		expect(board).toContain('box-shadow: 0 12px 32px color-mix(in srgb, var(--cn-backdrop-ink, var(--color-main-text)) 18%, transparent);')
		expect(board).toContain('box-shadow: 0 6px 16px color-mix(in srgb, var(--cn-backdrop-ink, var(--color-main-text)) 12%, transparent) !important;')
	})
})

describe('links on a card are not drawn in the on-primary ink', () => {
	// dossiq#5371: --color-primary-element-text is white on white in light, black on black in dark.
	it.each([
		['src/components/CnTasksWidget/CnTasksWidget.vue', '.cn-tasks-widget__view-all {'],
		['src/components/CnNoticeWidget/CnNoticeWidget.vue', '.cn-notice-widget__link {'],
	])('%s', (file, selector) => {
		const text = fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8')
		const at = text.indexOf(selector)
		expect(at).toBeGreaterThan(-1)
		const rule = text.slice(at, text.indexOf('}', at))
		expect(rule).toContain('color: var(--color-primary-element-light-text, var(--color-main-text));')
		expect(rule).not.toContain('var(--color-primary-element-text')
	})
})
