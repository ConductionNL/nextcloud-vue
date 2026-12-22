/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * dossiq layout sweep part 1 (DOSSIQ-FIXES batch 18): cards keep to their
 * column and cut a long status (dossiq#5304, #5324), a long status wraps in a
 * board table (#5319), a board card's pill stays inside the card (#5311), and
 * a disabled view segment shows not-allowed over its icon too (#5829). Read
 * from the stylesheets.
 */
const fs = require('fs')
const path = require('path')

const read = (file) => fs.readFileSync(path.join(__dirname, '../../src/css', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const index = read('look-board-index.css')
const board = read('board.css')

function bodiesFor(css, selector) {
	const re = /([^{}]+)\{([^{}]*)\}/g
	let body = ''
	let m
	while ((m = re.exec(css))) {
		if (m[1].split(',').map((s) => s.trim()).includes(selector)) {
			body += m[2]
		}
	}
	return body
}

describe('dossiq layout sweep part 1', () => {
	it('a card grid item and its card may shrink below their content (#5304, #5324)', () => {
		expect(bodiesFor(index, '.cn-look-board .cn-card-grid__item')).toMatch(/min-width:\s*0/)
		expect(bodiesFor(index, '.cn-look-board .cn-card-grid__item > .cn-object-card')).toMatch(/min-width:\s*0/)
	})

	it('a card status pill is cut with an ellipsis, the footer date never shrinks (#5304, #5324)', () => {
		const pill = bodiesFor(index, '.cn-look-board .cn-object-card--board .cn-object-card__status.cn-status-badge')
		expect(pill).toMatch(/text-overflow:\s*ellipsis/)
		expect(pill).toMatch(/max-width:\s*100%/)
		const meta = bodiesFor(index, '.cn-look-board .cn-object-card--board .cn-object-card__footer-meta')
		expect(meta).toMatch(/white-space:\s*nowrap/)
		expect(meta).toMatch(/flex-shrink:\s*0/)
		expect(bodiesFor(index, '.cn-look-board .cn-object-card--board .cn-object-card__footer')).toMatch(/flex-wrap:\s*wrap/)
	})

	it('a status badge in a board table wraps (#5319)', () => {
		expect(bodiesFor(index, '.cn-look-board .cn-table-container--board .cn-data-table td .cn-status-badge')).toMatch(/white-space:\s*normal/)
	})

	it('a board card pill stays inside the card (#5311)', () => {
		const pill = bodiesFor(board, '.cn-board-view.cn-board-view--board .cn-board-view__pill')
		expect(pill).toMatch(/max-width:\s*100%/)
		expect(pill).toMatch(/text-overflow:\s*ellipsis/)
	})

	it('a disabled view segment shows not-allowed over everything in it (#5829)', () => {
		expect(bodiesFor(index, '.cn-actions-bar__view-toggle-btn--disabled *')).toMatch(/cursor:\s*not-allowed/)
	})
})
