/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A registered dashboard widget waits in a placeholder shaped like what it
 * loads into, never in a spinner (Ruben's KVK-movie review, 3 Dec 2026: loading
 * states follow the loaded layout). Only the inline value spinners of the
 * delta and gauge figures are left, recorded here so the list can only shrink.
 *
 * @spec openspec/changes/archive/2026-12-05-widget-placeholder-row-variants/tasks.md#task-8
 */
const fs = require('fs')
const path = require('path')

const COMPONENTS = path.join(__dirname, '..', '..', 'src', 'components')
const STILL_SPINNING = ['CnDeltaWidget', 'CnGaugeWidget']

describe('registered dashboard widgets wait in their shape', () => {
	const registered = fs.readdirSync(COMPONENTS).filter((name) => {
		const index = path.join(COMPONENTS, name, 'index.js')
		return fs.existsSync(index) && fs.readFileSync(index, 'utf8').includes('registerDashboardWidget(')
	})

	it('finds the registered widgets', () => {
		expect(registered.length).toBeGreaterThan(50)
	})

	it.each(registered.filter((name) => !STILL_SPINNING.includes(name)))('%s draws no spinner', (name) => {
		const sfc = path.join(COMPONENTS, name, `${name}.vue`)
		if (!fs.existsSync(sfc)) {
			return
		}
		const template = fs.readFileSync(sfc, 'utf8').split('<script')[0]
		expect(template).not.toMatch(/<NcLoadingIcon\b/)
	})
})
