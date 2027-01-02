/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The Gantt layout on its own: bars, summary bars, arrows and the scale.
 */

import {
	buildGanttLayout,
	DAY,
	dependencyIdsOf,
	instantOf,
	paddedWindow,
	storedDateOf,
	ticksOf,
	UNGROUPED,
} from '../../src/utils/ganttLayout.js'

const at = (day) => Date.parse(day + 'T00:00:00Z')

const tasks = [
	{ id: 'a', project: 'Alpha', from: '2026-03-02', to: '2026-03-05' },
	{ id: 'b', project: 'Alpha', from: '2026-03-06', to: '2026-03-10', after: ['a'] },
	{ id: 'c', project: 'Beta', from: '2026-03-04', to: '2026-03-20', after: 'b' },
	{ id: 'd', project: '', from: '2026-03-01', to: '2026-03-02' },
	{ id: 'e', project: 'Beta', from: '', to: '2026-03-02' },
]

function layoutOf(extra = {}) {
	return buildGanttLayout({
		rows: tasks,
		startField: 'from',
		endField: 'to',
		dependsOnField: 'after',
		groupField: 'project',
		...extra,
	})
}

describe('bars', () => {
	it('puts every dated record on a line of its own, under its group', () => {
		const layout = layoutOf()

		expect(layout.groups.map((group) => group.key)).toEqual(['Alpha', 'Beta', UNGROUPED])
		expect(layout.lines.map((line) => (line.type === 'group' ? 'G:' + line.group.key : line.bar.key)))
			.toEqual(['G:Alpha', 'a', 'b', 'G:Beta', 'c', 'G:' + UNGROUPED, 'd'])
		expect(layout.lines[1].bar.start).toBe(at('2026-03-02'))
	})

	it('lists records without usable dates as unplanned, never drops them', () => {
		const layout = buildGanttLayout({
			rows: [...tasks, { id: 'f', from: '2026-03-09', to: '2026-03-01' }],
			startField: 'from',
			endField: 'to',
		})

		expect(layout.unplanned.map((row) => row.id)).toEqual(['e', 'f'])
		expect(layout.lines).toHaveLength(4)
	})

	it('draws one flat list without a group field', () => {
		const layout = layoutOf({ groupField: '' })

		expect(layout.lines.every((line) => line.type === 'bar')).toBe(true)
		expect(layout.lines.map((line) => line.bar.key)).toEqual(['d', 'a', 'c', 'b'])
	})

	it('spans the window from the earliest start to the latest end', () => {
		expect(layoutOf().window).toEqual({ from: at('2026-03-01'), to: at('2026-03-20') })
		expect(buildGanttLayout({}).window).toEqual({ from: null, to: null })
	})
})

describe('collapsed groups', () => {
	it('is one summary line from the earliest start to the latest end', () => {
		const layout = layoutOf({ collapsed: ['Alpha'] })

		const alpha = layout.groups.find((group) => group.key === 'Alpha')
		expect(alpha.collapsed).toBe(true)
		expect(alpha.summary).toEqual({ start: at('2026-03-02'), end: at('2026-03-10') })
		expect(layout.lines.map((line) => (line.type === 'group' ? 'G:' + line.group.key : line.bar.key)))
			.toEqual(['G:Alpha', 'G:Beta', 'c', 'G:' + UNGROUPED, 'd'])
	})

	it('drops an arrow that would point from a summary bar at itself', () => {
		const layout = layoutOf({ collapsed: ['Alpha'] })

		expect(layout.arrows.map((arrow) => arrow.from + '>' + arrow.to)).toEqual(['b>c'])
		expect(layout.arrows[0].fromLine).toBe(0)
	})
})

describe('dependencies', () => {
	it('is an arrow from the record waited on to the one that waits', () => {
		const layout = layoutOf()

		expect(layout.arrows.map((arrow) => [arrow.from, arrow.to, arrow.fromLine, arrow.toLine]))
			.toEqual([['b', 'c', 2, 4], ['a', 'b', 1, 2]])
	})

	it('marks an arrow late when the waiting record starts before the other ends', () => {
		const layout = layoutOf()

		expect(layout.arrows.find((arrow) => arrow.to === 'b').late).toBe(false)
		expect(layout.arrows.find((arrow) => arrow.to === 'c').late).toBe(true)
	})

	it('ignores unknown and self references', () => {
		const layout = buildGanttLayout({
			rows: [{ id: 'x', from: '2026-01-01', to: '2026-01-02', after: ['x', 'missing'] }],
			startField: 'from',
			endField: 'to',
			dependsOnField: 'after',
		})

		expect(layout.arrows).toEqual([])
	})

	it('reads one id, a list or reference objects', () => {
		expect(dependencyIdsOf('a')).toEqual(['a'])
		expect(dependencyIdsOf(['a', 2, '', null])).toEqual(['a', '2'])
		expect(dependencyIdsOf([{ id: 'a' }, { uuid: 'b' }, { value: 'c' }])).toEqual(['a', 'b', 'c'])
		expect(dependencyIdsOf(null)).toEqual([])
	})
})

describe('the scale', () => {
	const window = { from: at('2026-03-04'), to: at('2026-03-18') }

	it('starts and ends on whole weeks (Monday), days or months', () => {
		expect(paddedWindow(window, 'week')).toEqual({ from: at('2026-03-02'), to: at('2026-03-23') })
		expect(paddedWindow(window, 'day')).toEqual({ from: at('2026-03-04'), to: at('2026-03-19') })
		expect(paddedWindow(window, 'month')).toEqual({ from: at('2026-03-01'), to: at('2026-04-01') })
	})

	it('has a tick per unit', () => {
		expect(ticksOf(paddedWindow(window, 'week'), 'week')).toEqual([at('2026-03-02'), at('2026-03-09'), at('2026-03-16')])
		expect(ticksOf(paddedWindow(window, 'day'), 'day')).toHaveLength(15)
		expect(ticksOf({ from: null, to: null }, 'day')).toEqual([])
	})
})

describe('a moved date is stored in the shape it was read in', () => {
	it('keeps a bare date bare and writes anything else as a timestamp', () => {
		expect(storedDateOf('2026-03-02', at('2026-03-03'))).toBe('2026-03-03')
		expect(storedDateOf('2026-03-02T09:00:00Z', at('2026-03-03') + 9 * 3600 * 1000)).toBe('2026-03-03T09:00:00.000Z')
		expect(storedDateOf(null, at('2026-03-03'))).toBe('2026-03-03T00:00:00.000Z')
		expect(DAY).toBe(86400000)
	})

	it('reads a datetime without an offset as the wall time entered and writes it back without one', () => {
		expect(instantOf('2026-01-05T00:00')).toBe(at('2026-01-05'))
		expect(instantOf('2026-01-05 09:30:15')).toBe(Date.parse('2026-01-05T09:30:15Z'))
		expect(instantOf('2026-01-05T00:00:00+01:00')).toBe(Date.parse('2026-01-04T23:00:00Z'))
		expect(storedDateOf('2026-01-05T00:00', at('2026-01-06'))).toBe('2026-01-06T00:00')
		expect(storedDateOf('2026-01-05T09:30:15', Date.parse('2026-01-06T09:30:15Z'))).toBe('2026-01-06T09:30:15')
		expect(storedDateOf('2026-01-05 09:30', Date.parse('2026-01-06T09:30:00Z'))).toBe('2026-01-06 09:30')
		expect(storedDateOf('2026-01-05T09:30:15.250', Date.parse('2026-01-06T09:30:15.250Z'))).toBe('2026-01-06T09:30:15.250')
		expect(storedDateOf('2026-01-05T09:30:15.5', Date.parse('2026-01-06T09:30:15.500Z'))).toBe('2026-01-06T09:30:15.5')
		expect(storedDateOf('2026-01-05T09:30:15.250123', Date.parse('2026-01-06T09:30:15.250Z'))).toBe('2026-01-06T09:30:15.250123')
	})
})
