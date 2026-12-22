/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The board dialog in Nextcloud 34 and a dark theme: a destructive button is
 * drawn from the error element colour (#2208), the backdrop darkens in a dark
 * theme too (#2635), a dialog without buttons has no footer band (#2811), and
 * the purple and teal badge tones turn dark (#3259).
 */
const fs = require('fs')
const path = require('path')

const strip = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '')
const dialog = strip(fs.readFileSync(path.join(__dirname, '../../src/css/dialog.css'), 'utf8'))
const badge = strip(fs.readFileSync(path.join(__dirname, '../../src/css/badge.css'), 'utf8'))
const walkthroughSfc = fs.readFileSync(path.join(__dirname, '../../src/components/CnWalkthrough/CnWalkthrough.vue'), 'utf8')
const walkthrough = strip(walkthroughSfc.slice(walkthroughSfc.indexOf('<style')))

/**
 * The declarations of every rule whose selector list holds `selector`.
 *
 * @param {string} css The stylesheet.
 * @param {string} selector One selector.
 * @return {string}
 */
function rulesFor(css, selector) {
	const out = []
	const re = /([^{}]+)\{([^{}]*)\}/g
	let m
	while ((m = re.exec(css))) {
		if (m[1].split(/,(?![^(]*\))/).map((s) => s.trim()).includes(selector)) {
			out.push(m[2])
		}
	}
	return out.join('\n')
}

describe('board dialog in NC34 and dark (#2208 #2635 #2811)', () => {
	it('derives the danger fill from the error element colour', () => {
		expect(rulesFor(dialog, '.cn-dialog-board')).toContain('--cn-dialog-danger: color-mix(in srgb, var(--color-element-error, var(--color-error)) 80%, #000)')
	})

	it('dims the page with black, never with the text colour', () => {
		for (const selector of ['.modal-mask.cn-dialog-board', 'html[data-cn-board-look][data-cn-board-overlays] .modal-mask']) {
			const rules = rulesFor(dialog, selector)
			expect(rules).toContain('background-color: var(--cn-dialog-backdrop, rgba(0, 0, 0, 0.45))')
			expect(rules).not.toContain('--color-main-text')
		}
	})

	it('dims the page behind a board walkthrough as the board dialog does', () => {
		const rules = rulesFor(walkthrough, '.cn-walkthrough--board .cn-walkthrough__dim')
		expect(rules).toContain('background: var(--cn-dialog-backdrop, rgba(0, 0, 0, 0.45))')
		expect(rules).not.toContain('--color-main-text')
	})

	it('draws no footer band for a dialog without buttons', () => {
		const rules = rulesFor(dialog, '.cn-dialog-board .dialog .dialog__actions:empty')
		expect(rules).toContain('padding: 0')
		expect(rules).toContain('border-top: 0')
	})
})

describe('status badge tones in a dark theme (#3259)', () => {
	it('turns purple and teal dark under a dark theme and a dark default', () => {
		const dark = rulesFor(badge, 'body[data-themes*="dark"]')
		expect(dark).toContain('--cn-status-purple-bg: var(--nl-color-purple-light, #3a3460)')
		expect(dark).toContain('--cn-status-teal-text: var(--nl-color-teal-text, #bfe8ed)')
		expect(badge).toMatch(/@media \(prefers-color-scheme: dark\) \{\s*body\[data-themes\*="default"\] \{[^}]*--cn-status-purple-bg/)
	})
})
