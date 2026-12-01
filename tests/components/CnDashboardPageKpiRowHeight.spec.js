/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The KPI row starts at the height it settled at last time and holds it until
 * every KPI cell has drawn its widget (a lazily loaded widget draws nothing
 * at first), so the grid under it does not move down when they arrive.
 *
 * @spec openspec/changes/kpi-row-keeps-its-height/specs/dashboard-page/spec.md#requirement-the-kpi-row-starts-at-its-remembered-height
 */
import CnDashboardPage, { readKpiRowHeight, writeKpiRowHeight } from '../../src/components/CnDashboardPage/CnDashboardPage.vue'

const KEY = 'admin:pipelinq:MyWork:kpi-row'
const STORE = 'cn-kpi-row-height:' + KEY

/**
 * A KPI row element whose cells have drawn their widget or not.
 *
 * @param {boolean[]} drawn Per cell.
 * @param {number} height The row's height.
 * @return {object} The element stand-in.
 */
function row(drawn, height = 128) {
	return {
		querySelectorAll: () => drawn.map((d) => ({ firstElementChild: d ? {} : null })),
		getBoundingClientRect: () => ({ height }),
	}
}

describe('CnDashboardPage: KPI row height', () => {
	beforeEach(() => {
		window.localStorage.clear()
		jest.useFakeTimers()
	})

	afterEach(() => {
		jest.useRealTimers()
	})

	it('reads a remembered height only for the same viewport width', () => {
		writeKpiRowHeight(KEY, 128.4)
		expect(readKpiRowHeight(KEY)).toBe(128)
		expect(readKpiRowHeight('')).toBeNull()
		window.localStorage.setItem(STORE, JSON.stringify({ width: Math.round(window.innerWidth / 100) + 2, height: 128 }))
		expect(readKpiRowHeight(KEY)).toBeNull()
		window.localStorage.setItem(STORE, '{broken')
		expect(readKpiRowHeight(KEY)).toBeNull()
	})

	it('holds until every cell has drawn its widget, then remembers the settled height', () => {
		const self = {
			kpiRowHeldPx: 128,
			$refs: { kpiRow: { $el: row([true, false]) } },
			kpiRowMemoryKey: () => KEY,
		}
		CnDashboardPage.methods.holdKpiRowUntilDrawn.call(self)
		jest.advanceTimersByTime(200)
		expect(self.kpiRowHeldPx).toBe(128)
		self.$refs.kpiRow.$el = row([true, true], 131)
		jest.advanceTimersByTime(50)
		expect(self.kpiRowHeldPx).toBeNull()
		expect(window.localStorage.getItem(STORE)).toBeNull()
		jest.advanceTimersByTime(1500)
		expect(readKpiRowHeight(KEY)).toBe(131)
	})

	it('releases after 4s at the latest', () => {
		const self = { kpiRowHeldPx: 128, $refs: { kpiRow: { $el: row([false]) } }, kpiRowMemoryKey: () => KEY }
		CnDashboardPage.methods.holdKpiRowUntilDrawn.call(self)
		jest.advanceTimersByTime(3900)
		expect(self.kpiRowHeldPx).toBe(128)
		jest.advanceTimersByTime(200)
		expect(self.kpiRowHeldPx).toBeNull()
	})

	it('holds nothing without a KPI row', () => {
		const self = { kpiRowHeldPx: 128, $refs: {}, kpiRowMemoryKey: () => KEY }
		CnDashboardPage.methods.holdKpiRowUntilDrawn.call(self)
		expect(self.kpiRowHeldPx).toBeNull()
	})
})
