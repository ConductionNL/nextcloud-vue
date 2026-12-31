import { boardOfPresentation, settingsOfPresentation, viewModeOfPresentation } from '../../src/components/CnIndexPage/savedViewPresentation.js'

describe('viewModeOfPresentation', () => {
	const offered = ['table', 'cards', 'board', 'calendar', 'gallery']

	it('opens a saved gallery view in the gallery mode', () => {
		expect(viewModeOfPresentation({ viewType: 'gallery', gallery: { coverField: 'photo' } }, offered)).toBe('gallery')
	})

	it('maps OpenRegister kanban to the board mode', () => {
		expect(viewModeOfPresentation({ viewType: 'kanban' }, offered)).toBe('board')
	})

	it('opens a calendar view in the calendar mode', () => {
		expect(viewModeOfPresentation({ viewType: 'calendar' }, offered)).toBe('calendar')
	})

	it('keeps the reader mode for a view without a presentation', () => {
		expect(viewModeOfPresentation(null, offered)).toBeNull()
		expect(viewModeOfPresentation({}, offered)).toBeNull()
	})

	it('keeps the reader mode when the page does not offer the saved mode', () => {
		expect(viewModeOfPresentation({ viewType: 'tree' }, offered)).toBeNull()
	})

	it('reads one settings block of a presentation, empty when absent', () => {
		expect(settingsOfPresentation({ calendar: { dateField: 'due' } }, 'calendar')).toEqual({ dateField: 'due' })
		expect(settingsOfPresentation({ calendar: ['x'] }, 'calendar')).toEqual({})
		expect(settingsOfPresentation(null, 'calendar')).toEqual({})
	})

	it('reads a kanban presentation as board settings', () => {
		expect(boardOfPresentation({ kanban: { groupByField: 'stage', cardFields: ['title'], columnOrder: ['a'] } })).toEqual({ statusField: 'stage', cardFields: ['title'] })
		expect(boardOfPresentation({ kanban: { groupByField: '' } })).toEqual({})
		expect(boardOfPresentation(null)).toEqual({})
	})
})
