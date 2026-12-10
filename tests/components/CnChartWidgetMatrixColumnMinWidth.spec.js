/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A matrix can keep its columns legible (DqProcesanalyse "Heatmap van
 * doorlooptijd": 28 week columns at 48px scroll sideways instead of breaking
 * their heads letter by letter).
 *
 * @spec openspec/specs/chart-matrix-column-min-width/spec.md
 */
import { mount } from '@vue/test-utils'
import fs from 'fs'
import path from 'path'
import CnChartWidget from '../../src/components/CnChartWidget/CnChartWidget.vue'

const MATRIX = { type: 'matrix', categories: ['W15', 'W16'], series: [{ name: 'Ontvangen', data: [71, 126] }] }

function table(props) {
	const w = mount(CnChartWidget, { props: { ...MATRIX, ...props }, global: { provide: { cnWorkspaceContext: {} } } })
	return w.find('[role="table"], [role="grid"]')
}

describe('CnChartWidget matrix column min width', () => {
	it('gives every value column at least the declared width and lets the matrix scroll', () => {
		const t = table({ matrixColumnMinWidth: 48 })
		expect(t.attributes('style')).toContain('grid-template-columns: minmax(120px, max-content) repeat(2, minmax(48px, 1fr))')
		expect(t.classes()).toContain('cn-chart-widget__matrix--scroll')
	})

	it('keeps the shared width without it, or for a width that is not a positive number', () => {
		for (const props of [{}, { matrixColumnMinWidth: 0 }, { matrixColumnMinWidth: -5 }]) {
			const t = table(props)
			expect(t.attributes('style')).toContain('repeat(2, minmax(0, 1fr))')
			expect(t.classes()).not.toContain('cn-chart-widget__matrix--scroll')
		}
	})

	it('reaches the chart from a dashboard widget', () => {
		const page = fs.readFileSync(path.join(__dirname, '../../src/components/CnDashboardPage/CnDashboardPage.vue'), 'utf8')
		expect(page).toMatch(/'matrixColumnMinWidth',/)
	})
})
