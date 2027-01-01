/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The Gantt chart mounted: one scenario of the gantt-widget change per block.
 */

jest.mock('@nextcloud/l10n', () => ({
	translate: (app, text, params) => String(text).replace(/\{(\w+)\}/g, (_, key) => String((params || {})[key] ?? `{${key}}`)),
}))

const { mount, flushPromises } = require('@vue/test-utils')
const CnGanttView = require('../../src/components/CnGanttView/CnGanttView.vue').default

function tasks() {
	return [
		{ id: 'a', title: 'Design', project: 'Alpha', from: '2026-03-02', to: '2026-03-05' },
		{ id: 'b', title: 'Build', project: 'Alpha', from: '2026-03-06', to: '2026-03-10', after: ['a'] },
		{ id: 'c', title: 'Launch', project: 'Beta', from: '2026-03-12', to: '2026-03-20', after: 'b' },
		{ id: 'd', title: 'Someday', project: 'Beta' },
	]
}

/**
 * Mount the chart.
 *
 * @param {object} props Extra props.
 * @return {object} The wrapper.
 */
function mountGantt(props = {}) {
	return mount(CnGanttView, {
		attachTo: document.body,
		props: {
			rows: tasks(),
			startField: 'from',
			endField: 'to',
			dependsOnField: 'after',
			groupField: 'project',
			labelField: 'title',
			...props,
		},
	})
}

const bar = (wrapper, id) => wrapper.find(`[data-testid="cn-gantt-bar"][data-bar-id="${id}"]`)

describe('each record is a bar and each dependency an arrow', () => {
	it('renders a bar per dated record, named with both dates', () => {
		const wrapper = mountGantt()

		expect(wrapper.findAll('[data-testid="cn-gantt-bar"]')).toHaveLength(3)
		expect(bar(wrapper, 'b').attributes('aria-label')).toBe('Build, 2026-03-06 to 2026-03-10')
		expect(bar(wrapper, 'b').text()).toBe('Build')
	})

	it('draws an arrow for every dependency', () => {
		const wrapper = mountGantt()

		const arrows = wrapper.findAll('[data-testid="cn-gantt-arrow"]')
		expect(arrows.map((arrow) => arrow.attributes('data-from') + '>' + arrow.attributes('data-to')).sort())
			.toEqual(['a>b', 'b>c'])
		expect(arrows[0].attributes('d')).toMatch(/^M [\d.]+ [\d.]+ H [\d.]+ V [\d.]+ H [\d.]+$/)
	})

	it('places a later bar further along the axis', () => {
		const wrapper = mountGantt()

		const offset = (id) => parseFloat(bar(wrapper, id).attributes('style').match(/margin-inline-start: ([\d.]+)%/)[1])
		expect(offset('a')).toBeLessThan(offset('b'))
		expect(offset('b')).toBeLessThan(offset('c'))
	})

	it('lists a record without dates as unplanned', () => {
		const wrapper = mountGantt()

		const unplanned = wrapper.findAll('[data-testid="cn-gantt-unplanned-row"]')
		expect(unplanned).toHaveLength(1)
		expect(unplanned[0].attributes('aria-label')).toBe('Someday, no dates')
	})

	it('changes the scale with the zoom level', async () => {
		const wrapper = mountGantt()
		const ticks = () => wrapper.findAll('.cn-gantt-view__tick').length

		await wrapper.find('[data-testid="cn-gantt-zoom-day"]').trigger('click')
		const days = ticks()
		await wrapper.find('[data-testid="cn-gantt-zoom-month"]').trigger('click')

		expect(days).toBeGreaterThan(ticks())
		expect(wrapper.find('[data-testid="cn-gantt-zoom-month"]').attributes('aria-pressed')).toBe('true')
	})

	it('opens a record on a click', async () => {
		const wrapper = mountGantt()

		await bar(wrapper, 'a').trigger('click')

		expect(wrapper.emitted('row-click')[0][0].id).toBe('a')
	})
})

describe('the dependencies are available to assistive technology', () => {
	it('describes a bar by the records it waits on', () => {
		const wrapper = mountGantt()

		const ids = bar(wrapper, 'b').attributes('aria-describedby').split(' ')
		expect(wrapper.find('#' + ids[0]).text()).toBe('waits on Design')
	})

	it('gives a bar that waits on nothing no dependency description', () => {
		const wrapper = mountGantt()

		expect(bar(wrapper, 'a').attributes('aria-describedby')).toBeUndefined()
	})

	it('starts an arrow into a collapsed group at the summary bar edge', async () => {
		const rows = tasks().map((row) => (row.id === 'c' ? { ...row, after: 'a' } : row))
		const wrapper = mountGantt({ rows, collapsedGroups: ['Alpha'] })
		await flushPromises()

		const startX = (chart, from) => Number(chart.find(`[data-testid="cn-gantt-arrow"][data-from="${from}"][data-to="c"]`).attributes('d').split(' ')[1])
		// Expanded, the arrow leaves bar b at its end, which is the summary bar's end too.
		const expanded = mountGantt()

		expect(startX(wrapper, 'a')).toBeCloseTo(startX(expanded, 'b'), 5)
	})
})

describe('a collapsed group is one summary bar', () => {
	it('replaces the group bars with one bar from the earliest start to the latest end', async () => {
		const wrapper = mountGantt()

		await wrapper.find('[data-testid="cn-gantt-group-toggle"][data-group="Alpha"]').trigger('click')

		expect(bar(wrapper, 'a').exists()).toBe(false)
		expect(bar(wrapper, 'b').exists()).toBe(false)
		const summary = wrapper.find('[data-testid="cn-gantt-summary"][data-group="Alpha"]')
		expect(summary.attributes('aria-label')).toBe('Alpha, 2026-03-02 to 2026-03-10')
		expect(wrapper.find('[data-testid="cn-gantt-group-toggle"][data-group="Alpha"]').attributes('aria-expanded')).toBe('false')
	})

	it('expands again on a second click', async () => {
		const wrapper = mountGantt({ collapsedGroups: ['Alpha'] })
		expect(bar(wrapper, 'a').exists()).toBe(false)

		await wrapper.find('[data-testid="cn-gantt-group-toggle"][data-group="Alpha"]').trigger('click')

		expect(bar(wrapper, 'a').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-gantt-summary"]').exists()).toBe(false)
	})
})

describe('a dragged bar saves its new dates, and a refused save puts it back', () => {
	/**
	 * Drag bar `id` by `pixels` on a track `width` pixels wide.
	 *
	 * @param {object} wrapper The chart.
	 * @param {string} id The bar.
	 * @param {number} pixels How far.
	 * @param {number} width The track width.
	 * @return {Promise<void>}
	 */
	async function drag(wrapper, id, pixels, width = 210) {
		const element = bar(wrapper, id).element
		element.parentElement.getBoundingClientRect = () => ({ width })
		await bar(wrapper, id).trigger('pointerdown', { button: 0, clientX: 100 })
		window.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 100 + pixels }))
		await wrapper.vm.$nextTick()
		window.dispatchEvent(new Event('pointerup'))
		await flushPromises()
	}

	it('saves both dates moved by the same whole days, in the shape they were read in', async () => {
		const save = jest.fn().mockResolvedValue({})
		const wrapper = mountGantt({ editable: true, save })

		// The week scale runs 2 to 23 March: 21 days over 210 px, 10 px a day.
		await drag(wrapper, 'a', 30)

		expect(save).toHaveBeenCalledTimes(1)
		const move = save.mock.calls[0][0]
		expect(move.row.id).toBe('a')
		expect(move.startValue).toBe('2026-03-05')
		expect(move.endValue).toBe('2026-03-08')
		expect(wrapper.emitted('moved')).toHaveLength(1)
		expect(wrapper.find('[data-testid="cn-gantt-announce"]').text()).toBe('Design now runs from 2026-03-05 to 2026-03-08')
	})

	it('puts the bar back and says why when the save is refused', async () => {
		const save = jest.fn().mockRejectedValue(new Error('the sprint is closed'))
		const wrapper = mountGantt({ editable: true, save })

		await drag(wrapper, 'a', 30)

		expect(save).toHaveBeenCalledTimes(1)
		expect(bar(wrapper, 'a').attributes('aria-label')).toBe('Design, 2026-03-02 to 2026-03-05')
		expect(wrapper.emitted('move-refused')[0][0].error.message).toBe('the sprint is closed')
		expect(wrapper.find('[data-testid="cn-gantt-announce"]').text()).toBe('Design was not moved: the sprint is closed')
	})

	it('does not open the record on the click that ends a drag', async () => {
		const wrapper = mountGantt({ editable: true, save: jest.fn().mockResolvedValue({}) })

		await drag(wrapper, 'a', 30)
		await bar(wrapper, 'a').trigger('click')

		expect(wrapper.emitted('row-click')).toBeUndefined()
	})

	it('opens a record on the next click when the drop landed outside the bar', async () => {
		const wrapper = mountGantt({ editable: true, save: jest.fn().mockResolvedValue({}) })

		// No click follows a drop outside the bar; the next real click starts with a pointerdown.
		await drag(wrapper, 'a', 30)
		await bar(wrapper, 'b').trigger('pointerdown', { button: 2 })
		await bar(wrapper, 'b').trigger('click')

		expect(wrapper.emitted('row-click')[0][0].id).toBe('b')
	})

	it('does not move anything when the chart is not editable', async () => {
		const save = jest.fn().mockResolvedValue({})
		const wrapper = mountGantt({ save })

		await drag(wrapper, 'a', 30)

		expect(save).not.toHaveBeenCalled()
	})
})

describe('a datetime without an offset keeps the day that was entered', () => {
	const stamped = () => [
		{ id: 'a', title: 'Design', project: 'Alpha', from: '2026-01-05T00:00', to: '2026-01-08T00:00' },
	]

	it('names the entered day on the bar and the announcement, and saves in the same shape', async () => {
		const save = jest.fn().mockResolvedValue({})
		const wrapper = mountGantt({ rows: stamped(), editable: true, save })

		expect(bar(wrapper, 'a').attributes('aria-label')).toBe('Design, 2026-01-05 to 2026-01-08')

		await bar(wrapper, 'a').trigger('keydown', { key: 'ArrowRight' })
		await flushPromises()

		expect(save.mock.calls[0][0]).toMatchObject({ startValue: '2026-01-06T00:00', endValue: '2026-01-09T00:00' })
		expect(wrapper.find('[data-testid="cn-gantt-announce"]').text()).toBe('Design now runs from 2026-01-06 to 2026-01-09')
	})
})

describe('a cancelled touch drag puts the bar back', () => {
	it('restores the bar, saves nothing and removes the window listeners', async () => {
		const save = jest.fn().mockResolvedValue({})
		const wrapper = mountGantt({ editable: true, save })
		const removed = jest.spyOn(window, 'removeEventListener')

		bar(wrapper, 'a').element.parentElement.getBoundingClientRect = () => ({ width: 210 })
		await bar(wrapper, 'a').trigger('pointerdown', { button: 0, clientX: 100 })
		window.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 130 }))
		await wrapper.vm.$nextTick()
		expect(bar(wrapper, 'a').attributes('aria-label')).toBe('Design, 2026-03-05 to 2026-03-08')

		window.dispatchEvent(new Event('pointercancel'))
		await flushPromises()

		expect(save).not.toHaveBeenCalled()
		expect(bar(wrapper, 'a').attributes('aria-label')).toBe('Design, 2026-03-02 to 2026-03-05')
		const names = removed.mock.calls.map((call) => call[0])
		expect(names).toEqual(expect.arrayContaining(['pointermove', 'pointerup', 'pointercancel']))
		removed.mockRestore()
	})
})

describe('a keyboard user moves a focused bar with the arrow keys and hears the dates', () => {
	it('moves a day with an arrow key and a week with Shift', async () => {
		const save = jest.fn().mockResolvedValue({})
		const wrapper = mountGantt({ editable: true, save })

		await bar(wrapper, 'b').trigger('keydown', { key: 'ArrowRight' })
		await flushPromises()
		await bar(wrapper, 'c').trigger('keydown', { key: 'ArrowLeft', shiftKey: true })
		await flushPromises()

		expect(save.mock.calls[0][0]).toMatchObject({ startValue: '2026-03-07', endValue: '2026-03-11' })
		expect(save.mock.calls[1][0]).toMatchObject({ startValue: '2026-03-05', endValue: '2026-03-13' })
		expect(wrapper.find('[data-testid="cn-gantt-announce"]').text()).toBe('Launch now runs from 2026-03-05 to 2026-03-13')
	})

	it('tells a keyboard user how to move a bar', () => {
		const wrapper = mountGantt({ editable: true, save: jest.fn() })

		const hint = bar(wrapper, 'a').attributes('aria-describedby')
		expect(wrapper.find('#' + hint).text()).toContain('arrow keys')
	})

	it('ignores the arrow keys on a chart that is not editable', async () => {
		const save = jest.fn()
		const wrapper = mountGantt({ save })

		await bar(wrapper, 'b').trigger('keydown', { key: 'ArrowRight' })

		expect(save).not.toHaveBeenCalled()
		expect(bar(wrapper, 'a').attributes('aria-describedby')).toBeUndefined()
	})
})
