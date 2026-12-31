/**
 * No rounded board element carries its status edge as a border or inset shadow:
 * the edge is a straight bar on a ::before that stops where the corner starts.
 * @spec hydra openspec/architecture/adr-100-no-curved-accent-stripe.md
 */
const fs = require('fs')
const path = require('path')

const read = (file) => fs.readFileSync(path.join(__dirname, '../../src', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

const cases = [
	['components/CnBoardView/CnBoardView.vue', '.cn-board-view__card--overdue'],
	['components/CnObjectKanban/CnObjectKanban.vue', '.cn-object-kanban__card--overdue'],
	['components/CnWeekStripWidget/CnWeekStripWidget.vue', '.cn-week-strip__item--late'],
	['css/board.css', '.cn-board-view.cn-board-view--board .cn-board-view__card--overdue'],
	['components/CnFlowDetail/CnFlowCanvasMessages.vue', '.cn-flow-canvas-messages__item'],
	['css/look-board-index.css', '.cn-look-board .cn-object-card.cn-object-card--board.cn-object-card--accent'],
]

describe('status edges are straight bars', () => {
	it.each(cases)('%s: %s draws a ::before bar that stops at the corner', (file, selector) => {
		const css = read(file)
		const bar = css.indexOf(`${selector}::before {`)
		expect(bar).toBeGreaterThan(-1)
		const rule = css.slice(bar, css.indexOf('}', bar))
		expect(rule).toMatch(/inset-block: (var\(--[a-z-]+(, [0-9a-z]+)?\)|\d+px);/)
		expect(rule).toContain('border-inline-start:')
		const owner = css.indexOf(`${selector} {`)
		expect(owner).toBeGreaterThan(-1)
		const ownRule = css.slice(owner, css.indexOf('}', owner))
		expect(ownRule).not.toMatch(/box-shadow: inset|border-inline-start|border-left/)
	})

	it('the accent cards no longer widen their own start border', () => {
		expect(read('css/look-board-index.css')).not.toMatch(/border-inline-start-(width|color)/)
	})
})
