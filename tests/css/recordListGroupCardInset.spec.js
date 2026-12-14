/**
 * A row in a group card keeps the card's inset (board PqMobile, rows at
 * 12px 14px). The board look's hover bleed (-8px) put Mijn werk's titles and
 * due dates against the card's border on a phone (pipelinq pixel pass,
 * 7 Dec 2026).
 */
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '../..')
const lookBoard = fs.readFileSync(path.join(root, 'src/css/look-board.css'), 'utf8')
const widget = fs.readFileSync(path.join(root, 'src/components/CnRecordListWidget/CnRecordListWidget.vue'), 'utf8')

/**
 * The declarations of the first rule with exactly this selector.
 *
 * @param {string} css The stylesheet.
 * @param {string} selector The selector.
 * @return {string} The declarations, '' when there is no such rule.
 */
function rule(css, selector) {
	const at = css.indexOf(selector + ' {')
	return at < 0 ? '' : css.slice(at, css.indexOf('}', at))
}

describe('a row in a group card', () => {
	it('keeps the card inset in the board look instead of bleeding', () => {
		const body = rule(lookBoard, '.cn-look-board .cn-dashboard-page:not(.cn-look-nextcloud *) .cn-record-list--group-cards .cn-record-list__row--link')
		expect(body).toContain('margin-inline: 0;')
		expect(body).toContain('padding-inline: 14px;')
	})

	it('keeps the card inset in the default look', () => {
		expect(rule(widget, '.cn-record-list--group-cards .cn-record-list__row')).toContain('padding-inline: 14px;')
	})
})
