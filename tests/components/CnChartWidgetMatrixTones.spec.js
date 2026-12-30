/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The matrix tone cells (success, warning, error, danger) are visible against
 * the card in both themes: each mixes its status colour into the card
 * background itself instead of reading Nextcloud's *-light variables, which
 * are within 2% of white in the light theme and near-black in the dark one;
 * danger mixes in the most, and every tone keeps the main ink (dossiq#6067).
 *
 * @spec openspec/specs/chart-bar-list-and-matrix/spec.md
 */
import fs from 'fs'
import path from 'path'

const source = fs.readFileSync(path.resolve(__dirname, '../../src/components/CnChartWidget/CnChartWidget.vue'), 'utf8')
const style = source.slice(source.indexOf('<style'))

/**
 * The tone's own rule is the last one that names it alone: the shared rule
 * above them ends on `--danger {` too.
 *
 * @param {string} selector A CSS selector, written as in the stylesheet.
 * @return {string} The declarations of its own rule.
 */
function rule(selector) {
	const at = style.lastIndexOf(`${selector} {`)
	expect(at).toBeGreaterThan(-1)
	return style.slice(at, style.indexOf('}', at))
}

/**
 * @param {string} tone The tone.
 * @return {{colour: string, share: number}} The status colour and how much of it the cell mixes in.
 */
function mix(tone) {
	const match = rule(`.cn-chart-widget__matrix-cell--${tone}`).match(/background: color-mix\(in srgb, var\((--color-[a-z-]+)(?:, var\(--color-[a-z]+\))?\) (\d+)%, var\(--color-main-background\)\);/)
	expect(match).not.toBeNull()
	return { colour: match[1], share: Number(match[2]) }
}

describe('CnChartWidget matrix tones', () => {
	it('mixes each status colour into the card, never through the *-light variables', () => {
		expect(mix('success')).toEqual({ colour: '--color-success', share: 35 })
		expect(mix('warning')).toEqual({ colour: '--color-warning', share: 45 })
		// The strong red: on Nextcloud 34+ --color-error is the pale tint (#2208).
		expect(mix('error')).toEqual({ colour: '--color-element-error', share: 35 })
		expect(mix('danger')).toEqual({ colour: '--color-element-error', share: 60 })
		for (const tone of ['success', 'warning', 'error', 'danger']) {
			expect(rule(`.cn-chart-widget__matrix-cell--${tone}`)).not.toContain('-light')
		}
	})

	it('makes danger stronger than error', () => {
		expect(mix('danger').share).toBeGreaterThan(mix('error').share)
	})

	it('writes the main ink on every tone, also for a theme that reads the on-surface ink', () => {
		const shared = '.cn-chart-widget__matrix-cell--success,\n.cn-chart-widget__matrix-cell--warning,\n.cn-chart-widget__matrix-cell--error,\n.cn-chart-widget__matrix-cell--danger'
		const declarations = rule(shared)
		expect(declarations).toContain('color: var(--color-main-text);')
		expect(declarations).toContain('--nldesign-color-on-surface: var(--color-main-text);')
	})
})
