/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A KPI row tile whose audience check was read and refused the reader leaves
 * the row; a tile still waiting for that answer, or whose read failed, stays.
 *
 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-kpi-row-above-the-grid
 */
import CnDashboardPage from '../../src/components/CnDashboardPage/CnDashboardPage.vue'

const VISIBLE_WHEN = { endpoint: '/apps/x/api/widget-visibility', field: 'visible.a', op: 'eq', value: true }

/**
 * A page stand-in with the KPI row's inputs.
 *
 * @param {object} outcomes Condition outcome per widget id.
 * @param {object} extra Overrides.
 * @return {object} The `this` the computed and the method read.
 */
function page(outcomes, extra = {}) {
	const defs = {
		a: { id: 'a', type: 'stat', visibleWhen: VISIBLE_WHEN },
		b: { id: 'b', type: 'stat', visibleWhen: VISIBLE_WHEN },
		c: { id: 'c', type: 'stat' },
	}
	const self = {
		kpiRow: ['a', 'b', 'c'],
		gridEditable: false,
		widgetConditionOutcome: outcomes,
		getWidgetDef: (id) => defs[id] || null,
		hasWidgetSlot: () => false,
		isHiddenByWorkspace: () => false,
		widgetDisplayConfig: CnDashboardPage.methods.widgetDisplayConfig,
		...extra,
	}
	self.isRefusedKpi = CnDashboardPage.methods.isRefusedKpi.bind(self)
	return self
}

const ids = (self) => CnDashboardPage.computed.kpiRowItems.call(self).map((item) => item.widgetId)

describe('CnDashboardPage: a refused KPI tile leaves the row', () => {
	it('drops a tile whose condition was read and does not hold', () => {
		expect(ids(page({ a: { met: false }, b: { met: true } }))).toEqual(['b', 'c'])
	})

	it('keeps a tile still waiting for its answer', () => {
		expect(ids(page({}))).toEqual(['a', 'b', 'c'])
	})

	it('keeps a tile whose read failed', () => {
		expect(ids(page({ a: { met: false, failed: true }, b: { met: false, failed: true } }))).toEqual(['a', 'b', 'c'])
	})

	it('leaves nothing when every conditional tile is refused and the rest is unconditional', () => {
		expect(ids(page({ a: { met: false }, b: { met: false } }))).toEqual(['c'])
	})

	it('keeps every tile in edit mode', () => {
		expect(ids(page({ a: { met: false }, b: { met: false } }, { gridEditable: true }))).toEqual(['a', 'b', 'c'])
	})
})
