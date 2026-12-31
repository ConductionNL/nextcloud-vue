/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnStatGridWidget — figures in a grid inside one card (DqDagAfsluiten "Uw
 * dag": Geopend, Vastgelegd, Uren, Klaar te zetten). The cells read one shared
 * endpoint, and a cell can read its own; a cell with `visibleWhen` shows only
 * once its condition holds.
 *
 * @spec openspec/specs/stat-grid-widget/spec.md
 */
jest.mock('../../src/utils/visibleWhen.js', () => ({ evaluateVisibleWhen: jest.fn() }))
jest.mock('../../src/composables/useEndpointSource.js', () => ({
	...jest.requireActual('../../src/composables/useEndpointSource.js'),
	fetchSharedResponse: jest.fn(),
}))

import { flushPromises, mount } from '@vue/test-utils'
import CnStatGridWidget from '../../src/components/CnStatGridWidget/CnStatGridWidget.vue'
import { fetchSharedResponse } from '../../src/composables/useEndpointSource.js'
import { evaluateVisibleWhen } from '../../src/utils/visibleWhen.js'
import { isContentOnlyWidgetDef } from '../../src/utils/widgetDispatch.js'

const CnStatWidget = { name: 'CnStatWidget', props: ['content'], template: '<div class="stat" :data-label="content.label" />' }

const DAY = { url: '/apps/dossiq/api/personal-queue/end-of-day' }
const HOURS = { url: '/apps/humaniq/api/time-entries/summary' }

/**
 * @param {object} content The widget content.
 * @return {Promise<object>} The mounted grid.
 */
async function mountGrid(content) {
	const wrapper = mount(CnStatGridWidget, { props: { content }, global: { stubs: { CnStatWidget } } })
	await flushPromises()
	return wrapper
}

const cells = (wrapper) => wrapper.findAllComponents({ name: 'CnStatWidget' })

describe('CnStatGridWidget', () => {
	beforeEach(() => {
		evaluateVisibleWhen.mockReset()
		fetchSharedResponse.mockReset()
	})

	it('hands a cell condition on the grid\'s own url the grid\'s read, so one load asks it once', async () => {
		const answer = Promise.resolve({ teacher: 3 })
		fetchSharedResponse.mockReturnValue(answer)
		evaluateVisibleWhen.mockResolvedValue(true)
		const condition = { endpoint: DAY.url, field: 'teacher', op: 'gt', value: 0 }
		await mountGrid({ endpointSource: DAY, cells: [{ label: 'Opened', valueField: 'opened' }, { label: 'Teaching', valueField: 'teacher', visibleWhen: condition }] })
		expect(fetchSharedResponse).toHaveBeenCalledTimes(1)
		expect(fetchSharedResponse).toHaveBeenCalledWith({ url: DAY.url, method: 'GET', params: {} })
		const ctx = evaluateVisibleWhen.mock.calls[0][1]
		expect(ctx.remoteReads.get(DAY.url)).toBe(answer)
	})

	it('asks the shared cache again on every evaluation, so a refresh or an expired TTL reads the url again', async () => {
		fetchSharedResponse.mockImplementation(() => Promise.resolve({ teacher: 3 }))
		evaluateVisibleWhen.mockResolvedValue(true)
		const condition = { endpoint: DAY.url, field: 'teacher', op: 'gt', value: 0 }
		const gatedCells = [{ label: 'Opened', valueField: 'opened' }, { label: 'Teaching', valueField: 'teacher', visibleWhen: condition }]
		const wrapper = await mountGrid({ endpointSource: DAY, cells: gatedCells })
		await wrapper.setProps({ content: { endpointSource: DAY, cells: [...gatedCells, { label: 'Closed', valueField: 'closed', visibleWhen: condition }] } })
		await flushPromises()
		expect(fetchSharedResponse).toHaveBeenCalledTimes(2)
		const [first, second] = evaluateVisibleWhen.mock.calls.map(([, ctx]) => ctx.remoteReads).filter((reads, i, all) => all.indexOf(reads) === i)
		expect(first).not.toBe(second)
	})

	it('reads nothing for the conditions when no gated cell names the grid\'s url, or the grid\'s read has params', async () => {
		evaluateVisibleWhen.mockResolvedValue(true)
		await mountGrid({ endpointSource: DAY, cells: [{ label: 'Hours', valueField: 'hours', visibleWhen: { endpoint: HOURS.url, field: 'hours', op: 'gt', value: 0 } }] })
		await mountGrid({ endpointSource: { ...DAY, params: { view: 'mentor' } }, cells: [{ label: 'Opened', valueField: 'opened', visibleWhen: { endpoint: DAY.url, field: 'opened', op: 'gt', value: 0 } }] })
		expect(fetchSharedResponse).not.toHaveBeenCalled()
		for (const [, ctx] of evaluateVisibleWhen.mock.calls) {
			expect(ctx.remoteReads.size).toBe(0)
		}
	})

	it('draws a flat stacked figure per cell, in columns, over the shared endpoint', async () => {
		const wrapper = await mountGrid({
			columns: 2,
			endpointSource: DAY,
			cells: [
				{ label: 'Opened', valueField: 'figures.0.value', caption: '{figures.0.note}' },
				{ label: 'Recorded', valueField: 'figures.1.value', caption: '{figures.1.note}' },
			],
		})
		expect(wrapper.find('[data-testid="cn-stat-grid"]').attributes('style')).toContain('--cn-stat-grid-columns: 2')
		expect(cells(wrapper).map((cell) => cell.props('content'))).toEqual([
			{ label: 'Opened', valueField: 'figures.0.value', caption: '{figures.0.note}', endpointSource: DAY, layout: 'stacked', flat: true },
			{ label: 'Recorded', valueField: 'figures.1.value', caption: '{figures.1.note}', endpointSource: DAY, layout: 'stacked', flat: true },
		])
	})

	it('lets a cell read its own endpoint', async () => {
		evaluateVisibleWhen.mockResolvedValue(true)
		const wrapper = await mountGrid({
			endpointSource: DAY,
			cells: [{ label: 'Opened', valueField: 'opened' }, { label: 'Hours', valueField: 'hours', endpointSource: HOURS }],
		})
		expect(cells(wrapper).map((cell) => cell.props('content').endpointSource)).toEqual([DAY, HOURS])
	})

	it('shows a cell with visibleWhen only once its condition holds, and never on a no', async () => {
		const condition = { appInstalled: 'humaniq' }
		evaluateVisibleWhen.mockResolvedValue(false)
		const hidden = await mountGrid({ endpointSource: DAY, cells: [{ label: 'Opened', valueField: 'opened' }, { label: 'Hours', valueField: 'hours', endpointSource: HOURS, visibleWhen: condition }] })
		expect(evaluateVisibleWhen).toHaveBeenCalledWith(condition, expect.any(Object))
		expect(cells(hidden).map((cell) => cell.props('content').label)).toEqual(['Opened'])

		evaluateVisibleWhen.mockResolvedValue(true)
		const shown = await mountGrid({ endpointSource: DAY, cells: [{ label: 'Opened', valueField: 'opened' }, { label: 'Hours', valueField: 'hours', endpointSource: HOURS, visibleWhen: condition }] })
		expect(cells(shown).map((cell) => cell.props('content').label)).toEqual(['Opened', 'Hours'])
		expect(cells(shown)[1].props('content').visibleWhen).toBeUndefined()
	})

	it('draws nothing for a content without cells', async () => {
		const wrapper = await mountGrid({ endpointSource: DAY })
		expect(cells(wrapper)).toHaveLength(0)
	})

	it('boxes its figures with tiles: "box", and keeps them flat without it', async () => {
		const boxed = await mountGrid({ tiles: 'box', columns: 4, endpointSource: DAY, cells: [{ label: 'Oktober', valueField: 'month.amount' }] })
		expect(boxed.find('.cn-stat-grid').classes()).toContain('cn-stat-grid--tiles-box')

		const flat = await mountGrid({ endpointSource: DAY, cells: [{ label: 'Opened', valueField: 'opened' }] })
		expect(flat.find('.cn-stat-grid').classes()).not.toContain('cn-stat-grid--tiles-box')
	})

	it('puts each figure on a card of its own with tiles: "card", and boxes nothing then', async () => {
		const carded = await mountGrid({ tiles: 'card', columns: 4, endpointSource: DAY, cells: [{ label: 'Klachten per maand', valueField: 'opened' }] })
		const grid = carded.find('.cn-stat-grid')
		expect(grid.classes()).toContain('cn-stat-grid--tiles-card')
		expect(grid.classes()).not.toContain('cn-stat-grid--tiles-box')
	})

	it('takes the host\'s titled card on a detail page, since it draws no card of its own', () => {
		expect(isContentOnlyWidgetDef({ type: 'stat-grid' })).toBe(true)
	})
})
