/**
 * Cards, banners and the accent API draw their status edge as a straight bar on
 * a ::before that stops where the corner starts, never as a border or inset
 * shadow on the rounded element itself.
 * @spec hydra openspec/architecture/adr-100-no-curved-accent-stripe.md
 */
const fs = require('fs')
const path = require('path')

const read = (file) => fs.readFileSync(path.join(__dirname, '../../src', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

function ruleOf(css, selector) {
	const start = css.indexOf(`${selector} {`)
	expect(start).toBeGreaterThan(-1)
	return css.slice(start, css.indexOf('}', start))
}

const cases = [
	['components/CnBannerWidget/CnBannerWidget.vue', '.cn-banner-widget--attention', '--cn-banner-accent'],
	['components/CnDashboardPage/CnDashboardPage.vue', '.cn-dashboard-page__stale', '--color-warning'],
	['components/CnDetailGrid/CnDetailGrid.vue', '.cn-detail-grid--accent .cn-detail-grid__item', '--color-primary-element'],
	['components/CnObjectCard/CnObjectCard.vue', '.cn-object-card.cn-object-card--accent', '--cn-accent-color'],
]

describe('card and banner status edges are straight bars', () => {
	it.each(cases)('%s: %s draws a ::before bar that stops at the corner', (file, selector, colour) => {
		const css = read(file)
		const bar = ruleOf(css, `${selector}::before`)
		expect(bar).toMatch(/inset-block: var\(--[a-z-]+/)
		expect(bar).toMatch(new RegExp(`border-inline-start: \\d+px solid var\\(${colour}`))
		expect(bar).toContain('position: absolute;')

		const owner = ruleOf(css, selector)
		expect(owner).toContain('position: relative;')
		expect(owner).not.toMatch(/box-shadow: inset|border-inline-start|border-left/)
	})

	it.each([
		['success', '--color-element-success'],
		['warning', '--color-element-warning'],
		['error', '--color-element-error'],
		['info', '--color-element-info'],
		['primary', '--color-primary-element'],
	])('the %s accent of CnObjectCard sets the bar colour, not a start border', (variant, colour) => {
		const rule = ruleOf(read('components/CnObjectCard/CnObjectCard.vue'), `.cn-object-card.cn-object-card--accent-${variant}`)
		expect(rule).toContain(`--cn-accent-color: var(${colour});`)
		expect(rule).not.toContain('border-inline-start')
	})
})
