/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * On a phone the filter widget's selects shrink below NcSelect's 260px
 * minimum and the chips row stays inside its card (WCAG 1.4.10, pipelinq
 * issue 4426).
 *
 * @spec openspec/changes/filter-widget-reflows/specs/filter-widget-reflows/spec.md#requirement-the-workspace-filter-widget-fits-a-320px-viewport-req-fwr-001
 */

const { readFileSync } = require('fs')
const { resolve } = require('path')

const source = readFileSync(resolve(__dirname, '../../src/components/CnWorkspaceFilterWidget/CnWorkspaceFilterWidget.vue'), 'utf8')
const style = source.slice(source.indexOf('<style')).replace(/\/\*[\s\S]*?\*\//g, '')
const phone = style.slice(style.indexOf('@media (max-width: 640px)'))

/**
 * The declarations of the first rule in `text` with exactly this selector.
 *
 * @param {string} text CSS text.
 * @param {string} selector The selector.
 * @return {string} The declarations, or ''.
 */
function rule(text, selector) {
	for (const match of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
		if (match[1].trim() === selector) {
			return match[2]
		}
	}
	return ''
}

describe('CnWorkspaceFilterWidget on a phone', () => {
	it('outranks NcSelect\'s .nc-select.v-select.select minimum with a doubled class', () => {
		const block = rule(phone, '.cn-workspace-filter-widget--inline :deep(.v-select.v-select)')
		expect(block).toMatch(/min-width:\s*0/)
		// A single .v-select ties with NcSelect's three classes once scoped, and loses on order.
		expect(rule(phone, '.cn-workspace-filter-widget--inline :deep(.v-select)')).toBe('')
	})

	it('keeps the chips row inside its card', () => {
		const block = rule(phone, '.cn-workspace-filter-widget--chips')
		expect(block).toMatch(/min-width:\s*0/)
		expect(block).toMatch(/max-width:\s*100%/)
	})
})
