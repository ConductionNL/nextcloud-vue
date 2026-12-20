/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * When one conditional widget's predicate changes (a workspace token in its
 * url, an edited condition), only that widget's `visibleWhen` is read again;
 * the other conditional widgets keep their outcome without a new request.
 *
 * @spec openspec/specs/dashboard-page/spec.md
 */
import CnDashboardPage from '../../src/components/CnDashboardPage/CnDashboardPage.vue'
import { readVisibleWhenValue } from '../../src/utils/visibleWhen.js'

jest.mock('../../src/utils/visibleWhen.js', () => ({
	...jest.requireActual('../../src/utils/visibleWhen.js'),
	readVisibleWhenValue: jest.fn(),
}))

/**
 * A page stand-in with the inputs evaluateWidgetConditions() reads.
 *
 * @param {Array<object>} widgets The widget defs.
 * @return {object} The `this` the method runs on.
 */
function page(widgets) {
	const self = {
		widgets,
		normalizedViews: [],
		sectionContext: { workspace: { year: '2025' } },
		widgetConditionOutcome: {},
		widgetConditionsSettled: false,
		widgetEvalSeq: 0,
		widgetEvalSignature: null,
		widgetEvalByDef: {},
		isBannerDef: () => false,
		widgetDisplayConfig: CnDashboardPage.methods.widgetDisplayConfig,
	}
	self.evaluateWidgetConditions = CnDashboardPage.methods.evaluateWidgetConditions.bind(self)
	return self
}

const yearBound = { id: 'year', type: 'stat', visibleWhen: { endpoint: '/apps/x/api/count?year=@workspace.year', field: 'total', op: 'gt', value: 0 } }
const fixed = { id: 'fixed', type: 'stat', visibleWhen: { endpoint: '/apps/x/api/flags', field: 'on', op: 'eq', value: true } }

/**
 * The urls readVisibleWhenValue was asked to read, in call order.
 *
 * @return {Array<string>} The endpoints.
 */
const readEndpoints = () => readVisibleWhenValue.mock.calls.map(([cond]) => cond.endpoint)

describe('CnDashboardPage: a changed condition re-reads only its own widget', () => {
	beforeEach(() => {
		readVisibleWhenValue.mockReset()
		readVisibleWhenValue.mockImplementation(async (cond) => (cond.field === 'total' ? 3 : true))
	})

	it('reads every conditional widget on the first run', async () => {
		const self = page([yearBound, fixed])
		await self.evaluateWidgetConditions()

		expect(readEndpoints().sort()).toEqual(['/apps/x/api/count?year=@workspace.year', '/apps/x/api/flags'])
		expect(self.widgetConditionOutcome.year).toEqual({ met: true, value: 3 })
		expect(self.widgetConditionOutcome.fixed).toEqual({ met: true, value: true })
		expect(self.widgetConditionsSettled).toBe(true)
	})

	it('re-reads only the widget whose filled predicate changed when a workspace value changes', async () => {
		const self = page([yearBound, fixed])
		await self.evaluateWidgetConditions()
		readVisibleWhenValue.mockClear()

		self.sectionContext = { workspace: { year: '2026' } }
		await self.evaluateWidgetConditions()

		expect(readEndpoints()).toEqual(['/apps/x/api/count?year=@workspace.year'])
		expect(self.widgetConditionOutcome.fixed).toEqual({ met: true, value: true })
	})

	it('re-reads only the edited widget, and reads nothing when nothing changed', async () => {
		const self = page([yearBound, { ...fixed }])
		await self.evaluateWidgetConditions()
		readVisibleWhenValue.mockClear()

		await self.evaluateWidgetConditions()
		expect(readEndpoints()).toEqual([])

		self.widgets = [yearBound, { ...fixed, visibleWhen: { ...fixed.visibleWhen, endpoint: '/apps/x/api/flags2' } }]
		await self.evaluateWidgetConditions()
		expect(readEndpoints()).toEqual(['/apps/x/api/flags2'])
	})

	it('forgets a widget that left the conditional set, and reads it again when it returns', async () => {
		const self = page([yearBound, fixed])
		await self.evaluateWidgetConditions()

		self.widgets = [yearBound]
		await self.evaluateWidgetConditions()
		expect(Object.keys(self.widgetConditionOutcome)).toEqual(['year'])
		expect(Object.keys(self.widgetEvalByDef)).toEqual(['year'])

		readVisibleWhenValue.mockClear()
		self.widgets = [yearBound, fixed]
		await self.evaluateWidgetConditions()
		expect(readEndpoints()).toEqual(['/apps/x/api/flags'])
	})
})
