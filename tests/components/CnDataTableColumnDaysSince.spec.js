/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A column's `daysSince` reads whole days from a date field of the row to now
 * (env-commercial-ncvue option 7: a lead's days open on the commercial
 * dashboard), and a dotted key reads through a linked object the source
 * extended inline.
 */
const { mount } = require('@vue/test-utils')
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default

const DAY = 24 * 3600 * 1000
const iso = (offset) => new Date(Date.now() + offset).toISOString()

function cells(rows, columns) {
	const wrapper = mount(CnDataTable, {
		propsData: { rows, columns, rowKey: 'id' },
		stubs: { CnCellRenderer: { props: ['value'], template: '<span class="cell">{{ value }}</span>' } },
	})
	return wrapper.findAll('.cell').map((w) => w.text())
}

describe('CnDataTable: column daysSince', () => {
	const OPEN = { key: 'daysOpen', label: 'Days open', daysSince: 'createdAt' }

	it('counts whole days from the field to now', () => {
		expect(cells([
			{ id: '1', createdAt: iso(-3 * DAY - 3600 * 1000) },
			{ id: '2', createdAt: iso(-1000) },
			{ id: '3', createdAt: iso(2 * DAY) },
		], [OPEN])).toEqual(['3', '0', '0'])
	})

	it('leaves the cell empty without a date', () => {
		expect(cells([
			{ id: '1' },
			{ id: '2', createdAt: 'not a date' },
		], [OPEN])).toEqual(['', ''])
	})

	it('reads the date through a linked object', () => {
		expect(cells(
			[{ id: '1', stage: { enteredAt: iso(-10 * DAY - 1000) } }],
			[{ key: 'inStage', label: 'Days in stage', daysSince: 'stage.enteredAt' }],
		)).toEqual(['10'])
	})

	it('keeps a column without daysSince as before', () => {
		expect(cells(
			[{ id: '1', title: 'Lead', client: { name: 'Gemeente Zuiddrecht' } }],
			[{ key: 'title', label: 'Title' }, { key: 'client.name', label: 'Client' }],
		)).toEqual(['Lead', 'Gemeente Zuiddrecht'])
	})
})
