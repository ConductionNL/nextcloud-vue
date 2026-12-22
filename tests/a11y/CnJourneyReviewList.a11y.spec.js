/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Accessibility coverage for `CnJourneyReviewList`: the review of a list
 * answer, item by item, with the type each item is filed as and a Change
 * button per item.
 *
 * @spec openspec/specs/journey-runtime/spec.md#requirement-the-review-lists-a-list-answer-item-by-item
 */

const { expectAccessible } = require('../../src/testing/a11y.js')
const { mountAttached } = require('./support/mountAttached.js')
const CnJourneyReviewList = require('../../src/components/CnJourneyReviewList/CnJourneyReviewList.vue').default

const columns = [{ key: 'product', label: 'Product' }, { key: 'kenteken', label: 'Kenteken' }]
const headingOptions = [{ value: 'pv', label: 'Parkeervergunning' }, { value: 'ac', label: 'Afvalcontainer' }]
const write = { targetBy: 'product', targets: { pv: { typeValue: 'PV' }, ac: { typeValue: 'AC' } } }

describe('CnJourneyReviewList — accessibility', () => {
	let wrapper

	afterEach(() => {
		wrapper?.unmount()
	})

	it('has no WCAG 2.1 AA violations with two fileable products', async () => {
		wrapper = mountAttached(CnJourneyReviewList, {
			props: { items: [{ product: 'pv', kenteken: 'AB-12-CD' }, { product: 'ac' }], columns, headingOptions, write },
		})
		expect(wrapper.text()).toContain('Parkeervergunning')
		expect(wrapper.text()).toContain('Afvalcontainer')
		await expectAccessible(wrapper)
	})

	it('has no WCAG 2.1 AA violations with an item that cannot be filed', async () => {
		wrapper = mountAttached(CnJourneyReviewList, {
			props: { items: [{ product: 'pv' }, { product: 'onbekend' }], columns, headingOptions, write },
		})
		expect(wrapper.text()).toContain('cannot be filed')
		await expectAccessible(wrapper)
	})

	it('names the item each Change button returns to', () => {
		wrapper = mountAttached(CnJourneyReviewList, {
			props: { items: [{ product: 'pv' }, { product: 'ac' }], columns, headingOptions, write },
		})
		const buttons = wrapper.findAll('button')
		expect(buttons.length).toBe(2)
		const names = buttons.map((b) => (b.attributes('aria-label') || b.text()).trim())
		expect(new Set(names).size).toBe(2)
	})
})
