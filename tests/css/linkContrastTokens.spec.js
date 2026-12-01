/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Links on the page background take a text colour for that background, not
 * the text colour for a primary fill (WCAG 1.4.3, pipelinq#4425: the related
 * objects link read #ededed on #ffffff, 1.17:1).
 *
 * @spec openspec/changes/links-readable-on-the-page/specs/link-contrast/spec.md#requirement-a-link-on-the-page-background-is-drawn-in-a-text-colour-for-that-background-req-lrp-001
 */

const { readFileSync } = require('fs')
const { resolve } = require('path')

/**
 * The declaration blocks of every rule whose selector is exactly `selector`.
 *
 * @param {string} file Repository-relative path.
 * @param {string} selector The selector.
 * @return {Array<string>} The blocks.
 */
function blocksOf(file, selector) {
	const css = readFileSync(resolve(__dirname, '../..', file), 'utf8')
	const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
	return [...css.matchAll(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`, 'g'))].map((m) => m[1])
}

/**
 * The `color` value of a block, comments left out.
 *
 * @param {string} block A declaration block.
 * @return {string} The value, or ''.
 */
function colourOf(block) {
	const plain = block.replace(/\/\*[\s\S]*?\*\//g, '')
	const match = plain.match(/(?:^|[;\s])color:\s*([^;]+);/)
	return match ? match[1].trim() : ''
}

describe.each([
	['src/components/CnRelatedObjectsWidget/CnRelatedObjectsWidget.vue', '.cn-related-objects-widget__link', 2],
	['src/components/CnSettingsSection/CnSettingsSection.vue', '.cn-settings-section__footer-link a', 1],
])('%s %s', (file, selector, rules) => {
	it('takes a text colour for the page background', () => {
		const blocks = blocksOf(file, selector)
		expect(blocks).toHaveLength(rules)
		for (const block of blocks) {
			const colour = colourOf(block)
			expect(colour).toBe('var(--color-primary-element-light-text, var(--color-main-text))')
			expect(colour).not.toMatch(/--color-primary-element-text/)
		}
	})
})
