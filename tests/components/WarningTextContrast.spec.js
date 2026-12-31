/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Small warning text uses Nextcloud's warning TEXT token.
 *
 * `--color-element-warning` is meant for icons and borders: #BF7900 on white is
 * 3.5:1, below the 4.5:1 that normal-size text needs. The demo sweep
 * (nextcloud-vue#3662) found the KPI caption failing on portaliq's dashboard.
 * Captions, badges and breakdown values are small text, so they take
 * `--color-warning-text` (#664700 light, #FFEEC5 dark), which passes in both
 * modes. A large warning figure may keep the element token (3:1 applies).
 */

import fs from 'fs'
import path from 'path'

const read = (rel) => fs.readFileSync(path.join(__dirname, '../..', rel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/**
 * The declarations of one CSS rule, by exact selector.
 *
 * @param {string} css stylesheet text without comments
 * @param {string} selector the rule's selector
 * @return {string} the declaration block
 */
function rule(css, selector) {
	const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
	const m = css.match(new RegExp(escaped + '\\s*\\{([^}]*)\\}'))
	if (!m) {
		throw new Error('no rule for ' + selector)
	}
	return m[1]
}

describe('small warning text contrast', () => {
	const kpi = read('src/css/kpi-card.css')
	const stats = read('src/components/CnStatsBlock/CnStatsBlock.vue')

	it.each([
		['.cn-kpi-card__label--warning', kpi],
		['.cn-kpi-card__badge--warning', kpi],
		['.cn-stats-block__breakdown-value--invalid', stats],
	])('%s paints its text with --color-warning-text', (selector, css) => {
		const block = rule(css, selector)
		const color = block.match(/(^|[;\s])color:\s*([^;]+)/)
		expect(color).not.toBeNull()
		expect(color[2].trim()).toBe('var(--color-warning-text)')
		expect(block).not.toContain('--color-element-warning')
	})
})
