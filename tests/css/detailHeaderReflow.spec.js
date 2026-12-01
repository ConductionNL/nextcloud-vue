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

/**
 * Every `@media (max-width: 512px)` block of a stylesheet, joined.
 *
 * @param {string} text CSS text without comments.
 * @return {string} The blocks' inner text.
 */
function phoneBlocks(text) {
	const blocks = []
	let from = 0
	for (;;) {
		const start = text.indexOf('@media (max-width: 512px)', from)
		if (start === -1) {
			return blocks.join('\n')
		}
		let depth = 0
		for (let i = text.indexOf('{', start); i < text.length; i++) {
			if (text[i] === '{') {
				depth++
			} else if (text[i] === '}') {
				depth--
				if (depth === 0) {
					blocks.push(text.slice(text.indexOf('{', start) + 1, i))
					from = i
					break
				}
			}
		}
	}
}

describe('board index header at 320px (REQ-DHR-002)', () => {
	const index = phoneBlocks(readFileSync(resolve(__dirname, '../../src/css/look-board-index.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''))

	it('puts the header buttons on the row under the title', () => {
		const block = declarationsFor(index, '.cn-look-board .cn-index-page .cn-page-header .cn-index-page__header-buttons')
		expect(block).toMatch(/grid-column:\s*1 \/ -1/)
		expect(block).toMatch(/grid-row:\s*2/)
		expect(declarationsFor(index, '.cn-look-board .cn-index-page .cn-page-header .cn-header-trail')).toMatch(/grid-row:\s*3/)
	})

	it('lets the view controls wrap', () => {
		const block = declarationsFor(index, '.cn-look-board .cn-actions-bar--board .cn-actions-bar__view-controls')
		expect(block).toMatch(/flex-wrap:\s*wrap/)
		expect(block).toMatch(/max-width:\s*100%/)
	})
})
