/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnMarkGridWidget — days as a week-by-weekday grid of squares with marks and a
 * legend (board vaartveld/LqDetail "Aanwezigheid dit schooljaar").
 *
 * @spec openspec/specs/mark-grid-widget/spec.md
 */
jest.mock('../../src/composables/useEndpointSource.js', () => {
	const { ref } = require('vue')
	const state = { data: null }
	return {
		__state: state,
		useEndpointSource: jest.fn((source) => ({
			data: ref(source() ? state.data : null),
			loading: ref(false),
			error: ref(''),
		})),
	}
})

import { flushPromises, mount } from '@vue/test-utils'
import CnMarkGridWidget from '../../src/components/CnMarkGridWidget/CnMarkGridWidget.vue'
import { __state, useEndpointSource } from '../../src/composables/useEndpointSource.js'
import { LIBRARY_WIDGET_KEYS } from '../../src/utils/libraryWidgetKeys.js'
import { isContentOnlyWidgetDef } from '../../src/utils/widgetDispatch.js'

const SOURCE = { url: '/apps/learniq/api/pupils/@object.ncUserId/page', responsePath: 'attendanceWeeks' }

const ANSWER = {
	columns: [{ key: 'mon', label: 'ma' }, { key: 'tue', label: 'di' }, { key: 'wed', label: 'wo' }],
	rows: [
		{ key: '2026-37', label: 'Week 37', cells: { mon: { state: 'past' }, tue: { state: 'past', mark: 'L', tone: 'warning', label: 'Te laat' }, wed: { state: 'past' } } },
		{ key: '2026-38', label: 'Week 38', cells: { mon: { state: 'today' }, tue: { state: 'future' } } },
	],
	legend: [{ mark: 'L', tone: 'warning', text: '1 keer te laat' }, { mark: 'X', tone: 'error' }],
	note: 'Geen uren zonder melding',
}

/**
 * @param {object} content The widget content.
 * @return {Promise<object>} The mounted grid.
 */
async function mountGrid(content) {
	const wrapper = mount(CnMarkGridWidget, { props: { content } })
	await flushPromises()
	return wrapper
}

describe('CnMarkGridWidget', () => {
	beforeEach(() => {
		__state.data = ANSWER
		useEndpointSource.mockClear()
	})

	it('draws a row per week and a square per weekday, from its endpoint', async () => {
		const wrapper = await mountGrid({ endpointSource: SOURCE })
		expect(useEndpointSource).toHaveBeenCalled()
		expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual(['ma', 'di', 'wo'])
		expect(wrapper.findAll('tbody th').map((th) => th.text())).toEqual(['Week 37', 'Week 38'])
		expect(wrapper.findAll('.cn-mark-grid__slot')).toHaveLength(6)
	})

	it('marks a day in its tone with its label for a screen reader', async () => {
		const wrapper = await mountGrid({ endpointSource: SOURCE })
		const late = wrapper.find('[data-testid="cn-mark-grid-cell-2026-37-tue"]')
		expect(late.classes()).toEqual(expect.arrayContaining(['cn-mark-grid__cell--past', 'cn-mark-grid__cell--warning']))
		expect(late.attributes('title')).toBe('Te laat')
		expect(late.text()).toContain('L')
		expect(late.find('.hidden-visually').text()).toBe('Te laat')
	})

	it('outlines today, leaves days to come and missing days blank', async () => {
		const wrapper = await mountGrid({ endpointSource: SOURCE })
		const today = wrapper.find('[data-testid="cn-mark-grid-cell-2026-38-mon"]')
		expect(today.classes()).toContain('cn-mark-grid__cell--today')
		expect(today.attributes('aria-current')).toBe('date')
		expect(wrapper.find('[data-testid="cn-mark-grid-cell-2026-38-tue"]').classes()).toContain('cn-mark-grid__cell--future')
		expect(wrapper.find('[data-testid="cn-mark-grid-cell-2026-38-wed"]').classes()).toContain('cn-mark-grid__cell--future')
		expect(wrapper.find('[data-testid="cn-mark-grid-cell-2026-37-mon"]').attributes('aria-current')).toBeUndefined()
	})

	it('explains the marks under the grid and leaves out a legend entry without text', async () => {
		const wrapper = await mountGrid({ endpointSource: SOURCE })
		const lines = wrapper.findAll('.cn-mark-grid__legend-row')
		expect(lines).toHaveLength(1)
		expect(lines[0].text()).toContain('1 keer te laat')
		expect(lines[0].find('.cn-mark-grid__cell--warning').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-mark-grid-note"]').text()).toBe('Geen uren zonder melding')
	})

	it('shows its empty text for an answer without rows, and nothing without one', async () => {
		__state.data = { columns: ANSWER.columns, rows: [] }
		const withText = await mountGrid({ endpointSource: SOURCE, emptyText: 'Nog geen schooldagen' })
		expect(withText.find('[data-testid="cn-mark-grid-empty"]').text()).toBe('Nog geen schooldagen')
		const bare = await mountGrid({ endpointSource: SOURCE })
		expect(bare.find('table').exists()).toBe(false)
		expect(bare.find('[data-testid="cn-mark-grid-empty"]').exists()).toBe(false)
	})

	it('is a library widget that takes the host card', () => {
		expect(LIBRARY_WIDGET_KEYS).toContain('mark-grid')
		expect(isContentOnlyWidgetDef({ type: 'mark-grid' })).toBe(true)
	})
})
