/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A files browser's bar wraps its controls onto a second line when they do not
 * fit. They never shrink, so an unwrapped bar overflowed at its start and the
 * first control (the Columns chooser) sat outside the card, out of reach
 * (dossiq case Files tab at 1280px). Read from the component's stylesheet.
 */
const fs = require('fs')
const path = require('path')

const sfc = fs.readFileSync(path.join(__dirname, '../../src/components/CnFilesBrowser/CnFilesBrowser.vue'), 'utf8')
const css = sfc.slice(sfc.indexOf('<style')).replace(/\/\*[\s\S]*?\*\//g, '')

describe('the files browser bar', () => {
	it('wraps its controls instead of overflowing', () => {
		const match = css.match(/(^|\})\s*\.cn-files-browser__bar\s*\{([^}]*)\}/)
		expect(match).not.toBeNull()
		expect(match[2]).toMatch(/flex-wrap:\s*wrap/)
	})

	it('keeps its controls from shrinking', () => {
		expect(css).toMatch(/\.cn-files-browser__bar > :not\(\.cn-files-browser__crumbs\)\s*\{[^}]*flex-shrink:\s*0/)
	})
})
