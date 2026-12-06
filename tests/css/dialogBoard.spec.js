/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * jsdom lays nothing out, so the board dialog's measurements are asserted on
 * the stylesheet itself: the width cap, the frame, the header, the footer.
 *
 * @spec openspec/changes/archive/2026-12-05-screens-dialog-parity/tasks.md#task-2
 */
const fs = require('fs')
const path = require('path')

const css = fs.readFileSync(path.join(__dirname, '../../src/css/dialog.css'), 'utf8')
const BOARD_BODY = 'html[data-cn-board-look][data-cn-board-overlays]'
const indexCss = fs.readFileSync(path.join(__dirname, '../../src/css/index.css'), 'utf8')

describe('dialog.css', () => {
	it('is part of the library stylesheet', () => {
		expect(indexCss).toContain("@import './dialog.css'")
		expect(indexCss).toContain("@import './form-field.css'")
	})

	it('caps the width at the viewport minus 32px, so a 390px phone gets 358px', () => {
		expect(css).toMatch(/max-width:\s*min\(var\(--cn-dialog-width\),\s*calc\(100% - 32px\)\)/)
	})

	/**
	 * A dialog the board look did not open through CnDialog (an NcDialog or
	 * NcModal of the app's own) dims the page as the boards do: 45% of the
	 * text colour, not Nextcloud's 50% black (DqInstellen, DqFilterBewerken,
	 * DqFilterDelen: 122 against 146).
	 *
	 * @spec openspec/specs/board-modal-backdrop/spec.md#requirement-every-modal-in-a-board-app-dims-the-page-as-the-boards-do
	 */
	it('dims the page behind any modal of a board-look app', () => {
		const at = css.indexOf(`${BOARD_BODY} .modal-mask {`)
		expect(at).toBeGreaterThan(-1)
		expect(css.slice(at, css.indexOf('}', at))).toContain('background-color: color-mix(in srgb, var(--color-main-text) 45%, transparent)')
	})

	it('scopes every rule under the board container or the shell frame', () => {
		const selectors = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/^[^{}@]+(?=\{)/gm).map((s) => s.trim())
		for (const selector of selectors) {
			for (const part of selector.split(/,(?![^(]*\))/).map((p) => p.trim())) {
				if (part.startsWith(BOARD_BODY)) {
					continue
				}
				expect(part).toMatch(/cn-dialog-board|cn-dialog--shell|cn-dialog-header|cn-dialog__/)
			}
		}
	})

	// NcButton's `.button-vue[data-v-…]` (two parts) can load after the
	// library sheet in a spawned dialog; the rule needs three parts to win.
	it('hides NcModal\'s own close button above NcButton\'s display rule', () => {
		expect(css).toMatch(/\.modal-mask\.cn-dialog-board \.modal-container__close\s*\{\s*display:\s*none;/)
	})

	it('draws the frame: radius 12, shadow 0 12px 40px at 28%, backdrop at 45%', () => {
		expect(css).toMatch(/border-radius:\s*var\(--cn-board-card-radius,\s*12px\)/)
		expect(css).toMatch(/box-shadow:\s*0 12px 40px color-mix\(in srgb, var\(--color-main-text\) 28%, transparent\)/)
		expect(css).toMatch(/color-mix\(in srgb, var\(--color-main-text\) 45%, transparent\)/)
	})

	it('draws the header: 20px/700 title, 13px/600 kicker, 36px round close', () => {
		// The title rule holds in both looks (dialog-shell REQ-DG-023); the
		// board sets it at 20px.
		expect(css).toMatch(/\.cn-dialog-header__title\s*\{[^}]*font-weight:\s*700/)
		expect(css).toMatch(/\.cn-dialog-board \.cn-dialog-header \.cn-dialog-header__title\s*\{[^}]*font-size:\s*20px;/)
		// The boards set the title at the font's normal line height (24px at
		// 20px, DqNieuweZaak, DqUwWachtrij), not 1.3.
		expect(css).toMatch(/\.cn-dialog-header__title\s*\{[^}]*line-height:\s*normal;/)
		expect(css).toMatch(/\.cn-dialog-header__eyebrow\s*\{[^}]*font-size:\s*13px;[^}]*font-weight:\s*600;[^}]*letter-spacing:\s*var\(--cn-dialog-eyebrow-tracking/)
		expect(css).toMatch(/\.cn-dialog-header__close(\.button-vue)?\s*\{[^}]*width:\s*36px;[^}]*height:\s*36px;[^}]*border-radius:\s*50%/)
	})

	it('draws the body and footer: 18px gap, 16px 24px with a 1px hairline, 10px between buttons', () => {
		expect(css).toMatch(/\.dialog__content\s*\{[^}]*gap:\s*18px/)
		expect(css).toMatch(/\.dialog__actions\s*\{[^}]*gap:\s*10px;[^}]*padding:\s*16px 24px;[^}]*border-top:\s*1px solid var\(--color-border\)/)
		expect(css).toMatch(/\.cn-dialog-board \.dialog \.dialog__actions\s*\{[^}]*margin:\s*0;/)
	})

	it('puts the tertiary region at the far left and fills a destructive primary with the danger token', () => {
		expect(css).toMatch(/\.cn-dialog__tertiary\s*\{[^}]*margin-inline-end:\s*auto/)
		// Nextcloud 34 made --color-error the pale error background; the filled red is --color-element-error.
		expect(css).toMatch(/--cn-dialog-danger:\s*color-mix\(in srgb, var\(--color-element-error, var\(--color-error\)\) 80%, #000\)/)
		expect(css).toMatch(/background-color:\s*var\(--cn-dialog-danger\)/)
		expect(css).toMatch(/\.button-vue--error\s*\{[^}]*border-width:\s*0;/)
	})

	it('holds a type-to-confirm button at 45% opacity', () => {
		expect(css).toMatch(/\.cn-dialog__confirm-pending\s*\{[^}]*opacity:\s*0\.45/)
	})

	// LpDiscardChanges: Discard is white, outlined and lettered #a30000 beside a filled Keep editing.
	it('draws a danger-outline button for a destructive act that is not the primary', () => {
		const at = css.indexOf('.cn-dialog-board .dialog__actions .cn-dialog__danger-outline {')
		expect(at).toBeGreaterThan(-1)
		const rule = css.slice(at, css.indexOf('}', at))
		expect(rule).toContain('border: 1px solid var(--cn-dialog-danger)')
		expect(rule).toContain('background-color: var(--color-main-background)')
		expect(rule).toContain('color: var(--cn-dialog-danger)')
	})
})
