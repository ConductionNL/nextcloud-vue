/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * A row mark (`rowMark`): a 4px bar at the start of a row's first cell in the
 * colour of the row's state, as board kvk/Dashboard marks its list rows.
 * CnObjectListWidget's `content.rowMark` (a due rule) names the state.
 *
 * @spec openspec/changes/data-table-row-mark/specs/data-table-row-mark/spec.md#requirement-a-row-can-carry-a-mark-in-the-colour-of-its-state
 */

jest.mock('@nextcloud/router', () => ({ generateUrl: (p) => `/index.php${p}` }))
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))

const { mount } = require('@vue/test-utils')
const CnDataTable = require('../../src/components/CnDataTable/CnDataTable.vue').default
const { dueStateForRow } = require('../../src/utils/dueRule.js')
const CnObjectListWidget = require('../../src/components/CnObjectListWidget/CnObjectListWidget.vue').default

const rows = [
	{ id: '1', title: 'Late', state: 'overdue' },
	{ id: '2', title: 'Soon', state: 'soon' },
	{ id: '3', title: 'Fine', state: 'ok' },
	{ id: '4', title: 'None', state: null },
]
const columns = [
	{ key: 'title', label: 'Title' },
	{ key: 'state', label: 'State' },
]
const stubs = { CnCellRenderer: { props: ['value'], template: '<span class="cell">{{ value }}</span>' } }

/**
 * The mark modifier per body row, '' for a row without a mark.
 *
 * @param {object} wrapper The mounted wrapper.
 * @return {Array<string>} One entry per row.
 */
function marks(wrapper) {
	const trs = wrapper.findAll('tbody tr')
	const out = []
	for (let i = 0; i < trs.length; i++) {
		const mark = trs.at(i).find('[data-testid="cn-row-mark"]')
		out.push(mark.exists() ? mark.classes().find((c) => c.startsWith('cn-table-row__mark--')).replace('cn-table-row__mark--', '') : '')
	}
	return out
}

describe('CnDataTable row mark', () => {
	it('draws a mark in the row state\'s colour class in the first cell only', () => {
		const wrapper = mount(CnDataTable, { propsData: { rows, columns, rowMark: (row) => row.state }, stubs })
		expect(marks(wrapper)).toEqual(['overdue', 'soon', 'ok', ''])
		const first = wrapper.find('tbody tr')
		expect(first.findAll('td').at(0).find('[data-testid="cn-row-mark"]').exists()).toBe(true)
		expect(first.findAll('td').at(0).classes()).toContain('cn-table-col--marked')
		expect(first.findAll('td').at(1).find('[data-testid="cn-row-mark"]').exists()).toBe(false)
		expect(first.find('[data-testid="cn-row-mark"]').attributes('aria-hidden')).toBe('true')
	})

	it('draws no mark without the prop or for an unknown state', () => {
		const plain = mount(CnDataTable, { propsData: { rows, columns }, stubs })
		expect(plain.findAll('[data-testid="cn-row-mark"]').length).toBe(0)
		expect(plain.findAll('.cn-table-col--marked').length).toBe(0)
		const odd = mount(CnDataTable, { propsData: { rows, columns, rowMark: () => 'purple' }, stubs })
		expect(odd.findAll('[data-testid="cn-row-mark"]').length).toBe(0)
	})

	it('reads a due rule the way CnObjectListWidget content.rowMark does', () => {
		const now = new Date(2026, 11, 1, 12)
		const rule = { field: 'due', variantWhen: [{ op: 'lt', value: 0, variant: 'error' }, { op: 'lte', value: 7, variant: 'warning' }] }
		expect(dueStateForRow({ due: '2026-11-28' }, rule, now)).toBe('overdue')
		expect(dueStateForRow({ due: '2026-12-05' }, rule, now)).toBe('soon')
		expect(dueStateForRow({ due: '2027-01-20' }, rule, now)).toBe('ok')
		expect(dueStateForRow({ due: null }, rule, now)).toBeNull()
	})

	it('turns CnObjectListWidget content.rowMark into the table\'s rowMark, none without a field', () => {
		const rowMark = CnObjectListWidget.computed.rowMark
		expect(rowMark.call({ content: {} })).toBeNull()
		expect(rowMark.call({ content: { rowMark: { field: '' } } })).toBeNull()
		const fn = rowMark.call({ content: { rowMark: { field: 'due', soonDays: 3 } } })
		expect(typeof fn).toBe('function')
		expect(fn({ due: '2000-01-01' })).toBe('overdue')
		expect(fn({})).toBeNull()
	})

	it('draws the muted mark for a muted row, as a known state', () => {
		const wrapper = mount(CnDataTable, { propsData: { rows: [{ id: '1', title: 'Paused', state: 'muted' }], columns, rowMark: (row) => row.state }, stubs })
		expect(marks(wrapper)).toEqual(['muted'])
	})

	it('mutes a CnObjectListWidget row matching content.rowMark.mutedWhen, whatever its date', () => {
		const rowMark = CnObjectListWidget.computed.rowMark
		const fn = rowMark.call({ content: { rowMark: { field: 'due', mutedWhen: { field: 'waitingOn', op: 'notEmpty' } } } })
		expect(fn({ due: '2000-01-01', waitingOn: 'initiator' })).toBe('muted')
		expect(fn({ waitingOn: 'initiator' })).toBe('muted')
		expect(fn({ due: '2000-01-01', waitingOn: '' })).toBe('overdue')
		expect(fn({ due: '2000-01-01' })).toBe('overdue')
		const list = rowMark.call({ content: { rowMark: { field: 'due', mutedWhen: [{ field: 'waitingOn', op: 'notEmpty' }, { field: 'kind', value: 'case' }] } } })
		expect(list({ due: '2000-01-01', waitingOn: 'x', kind: 'case' })).toBe('muted')
		expect(list({ due: '2000-01-01', waitingOn: 'x', kind: 'task' })).toBe('overdue')
		const empty = rowMark.call({ content: { rowMark: { field: 'due', mutedWhen: [] } } })
		expect(empty({ due: '2000-01-01', waitingOn: 'x' })).toBe('overdue')
	})
})
