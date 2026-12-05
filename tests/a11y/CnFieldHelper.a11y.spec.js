/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Accessibility coverage for a help-bearing field (field-help-in-place task 4):
 * a schema property's `x-help` behind the "About {label}" button, closed and
 * opened, and beside a validation error.
 */

const CnFieldHelper = require('../../src/components/CnFieldHelper/CnFieldHelper.vue').default
const { expectAccessible } = require('../../src/testing/a11y.js')
const { fieldsFromSchema } = require('../../src/utils/schema.js')
const { mountAttached } = require('./support/mountAttached.js')

const schema = {
	properties: {
		category: {
			type: 'string',
			title: 'Woo category',
			description: 'The category this document is published under.',
			'x-help': { en: 'Pick the category from article 3.3 of the Woo.', nl: 'Kies de categorie uit artikel 3.3 van de Woo.' },
		},
	},
}

describe('CnFieldHelper with x-help: accessibility', () => {
	let wrapper
	let field

	beforeAll(() => {
		field = fieldsFromSchema(schema, { language: 'en' }).find((f) => f.key === 'category')
	})

	afterEach(() => {
		wrapper?.unmount()
	})

	it('reads the help from the schema', () => {
		expect(field.help).toBe('Pick the category from article 3.3 of the Woo.')
	})

	it('has no WCAG 2.1 AA violations with the help closed', async () => {
		wrapper = mountAttached(CnFieldHelper, { propsData: { text: field.description, help: field.help, label: field.label } })
		expect(wrapper.find('.cn-field-helper__trigger').attributes('aria-label')).toBe('About Woo category')
		await expectAccessible(wrapper)
	})

	it('has no WCAG 2.1 AA violations with the help opened', async () => {
		wrapper = mountAttached(CnFieldHelper, { propsData: { text: field.description, help: field.help, label: field.label } })
		await wrapper.find('.cn-field-helper__trigger').trigger('click')
		expect(wrapper.find('.cn-field-helper__trigger').attributes('aria-expanded')).toBe('true')
		expect(wrapper.find('.cn-field-helper__live').text()).toContain('article 3.3')
		await expectAccessible(wrapper)
		// The popover is teleported out of the field; check what it puts on the page too.
		await expectAccessible(document.body)
	})

	it('has no WCAG 2.1 AA violations beside a validation error', async () => {
		wrapper = mountAttached(CnFieldHelper, { propsData: { text: field.description, help: field.help, label: field.label, error: 'Required' } })
		await expectAccessible(wrapper)
	})
})
