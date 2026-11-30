/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The board detail header reflows at 320px (WCAG 1.4.10, pipelinq#4426): in
 * the mobile column the title block and the breadcrumb row take the column's
 * width, and a crumb shrinks with an ellipsis.
 *
 * @spec openspec/changes/detail-header-reflows/specs/detail-header-reflows/spec.md#requirement-the-board-detail-header-fits-a-320px-viewport-req-dhr-001
 */

const { readFileSync } = require('fs')
const { resolve } = require('path')

const css = readFileSync(resolve(__dirname, '../../src/css/look-board-detail.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/**
 * The declarations of every rule whose selector list contains `selector`,
 * inside `scope` (a media block's text, or the whole file), joined.
 *
 * @param {string} scope CSS text.
 * @param {string} selector One selector of the list.
 * @return {string} The declarations, or ''.
 */
function declarationsFor(scope, selector) {
	const found = []
	for (const match of scope.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
		const selectors = match[1].split(',').map((s) => s.trim())
		if (selectors.includes(selector)) {
			found.push(match[2])
		}
	}
	return found.join('\n')
}

const mobile = (() => {
	const start = css.indexOf('@media (max-width: 768px)')
	let depth = 0
	for (let i = css.indexOf('{', start); i < css.length; i++) {
		if (css[i] === '{') {
			depth++
		} else if (css[i] === '}') {
			depth--
			if (depth === 0) {
				return css.slice(start, i + 1)
			}
		}
	}
	return ''
})()

describe('board detail header at 320px', () => {
	it.each([
		'.cn-look-board .cn-detail-page__header--board > :first-child',
		'.cn-look-board .cn-detail-page__header--board > .cn-detail-page__header-row2',
	])('%s takes the column width below 768px', (selector) => {
		const block = declarationsFor(mobile.slice(mobile.indexOf('{') + 1), selector)
		expect(block).toMatch(/align-self:\s*stretch/)
		expect(block).toMatch(/max-width:\s*100%/)
	})

	it('lets a breadcrumb crumb shrink and end in an ellipsis', () => {
		const crumb = '.cn-look-board .cn-detail-page__header-row2 .cn-detail-page__breadcrumbs .vue-crumb .button-vue__wrapper'
		expect(declarationsFor(css, crumb)).toMatch(/min-width:\s*0/)
		const text = declarationsFor(css, '.cn-look-board .cn-detail-page__header-row2 .cn-detail-page__breadcrumbs .vue-crumb .button-vue__text')
		expect(text).toMatch(/text-overflow:\s*ellipsis/)
		expect(text).toMatch(/overflow:\s*hidden/)
	})
})
