/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Accessibility coverage for the OpenAPI reference (openapi-reference-component
 * task 3): calls are buttons with `aria-expanded`, opened calls show captioned
 * tables, and the filter's status line is a polite live region.
 */

const CnApiReference = require('../../src/components/CnApiReference/CnApiReference.vue').default
const { expectAccessible } = require('../../src/testing/a11y.js')
const fixture = require('../fixtures/openapi/vergunningen.oas.json')
const { mountAttached } = require('./support/mountAttached.js')

describe('CnApiReference: accessibility', () => {
	let wrapper

	afterEach(() => {
		wrapper?.unmount()
	})

	it('has no WCAG 2.1 AA violations with every call closed', async () => {
		wrapper = mountAttached(CnApiReference, { propsData: { document: JSON.parse(JSON.stringify(fixture)) } })
		const toggles = wrapper.findAll('.cn-api-operation__toggle')
		expect(toggles.length).toBeGreaterThan(1)
		toggles.forEach((toggle) => expect(toggle.attributes('aria-expanded')).toBe('false'))
		expect(wrapper.find('[data-testid="cn-api-reference-status"]').attributes('aria-live')).toBe('polite')
		await expectAccessible(wrapper)
	})

	it('has no WCAG 2.1 AA violations with every call opened', async () => {
		wrapper = mountAttached(CnApiReference, { propsData: { document: JSON.parse(JSON.stringify(fixture)) } })
		for (const toggle of wrapper.findAll('.cn-api-operation__toggle')) {
			await toggle.trigger('click')
			expect(toggle.attributes('aria-expanded')).toBe('true')
		}
		const tables = wrapper.findAll('table')
		expect(tables.length).toBeGreaterThan(0)
		tables.forEach((table) => expect(table.find('caption').exists()).toBe(true))
		await expectAccessible(wrapper)
	})
})
