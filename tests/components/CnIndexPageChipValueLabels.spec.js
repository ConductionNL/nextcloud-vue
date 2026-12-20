/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The Active line's chips and the badge cell name a value in words: the
 * schema's value labels and `oneOf` titles, and "Yes"/"No" for a boolean,
 * never the raw "active" or "false" (sweep 16 Dec 2026).
 */

const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default
const CnCellRenderer = require('../../src/components/CnCellRenderer/CnCellRenderer.vue').default

/**
 * A minimal component instance for `activeFilterValueLabel`.
 *
 * @param {object} properties The schema's properties.
 * @return {object} The `this` the method reads.
 */
function page(properties) {
	return {
		filterLabels: {},
		refLabels: {},
		effectiveFacetData: {},
		effectiveSchema: { properties },
		filterMenuFields: [],
		sidebar: {},
		sourceConfig: {},
		cnTranslate: (text) => text,
		isGroupFilter: () => false,
	}
}

const label = (ctx, key, value) => CnIndexPage.methods.activeFilterValueLabel.call(ctx, key, value)

describe('CnIndexPage — a chip names its value', () => {
	it('reads the property\'s enumLabels', () => {
		const ctx = page({ status: { type: 'string', enum: ['active'], enumLabels: { active: 'Actief' } } })
		expect(label(ctx, 'status', 'active')).toBe('Actief')
	})

	it('reads x-enum-labels on the items of a list property', () => {
		const ctx = page({ tags: { type: 'array', items: { type: 'string', 'x-enum-labels': { urgent: 'Spoed' } } } })
		expect(label(ctx, 'tags', 'urgent')).toBe('Spoed')
	})

	it('says Yes or No for a boolean, not true or false', () => {
		const ctx = page({ concept: { type: 'boolean' } })
		expect(label(ctx, 'concept', false)).toBe('No')
		expect(label(ctx, 'concept', 'true')).toBe('Yes')
	})

	it('keeps the page\'s own filterLabels first', () => {
		const ctx = page({ concept: { type: 'boolean' } })
		ctx.filterLabels = { concept: { values: { false: 'Definitief' } } }
		expect(label(ctx, 'concept', false)).toBe('Definitief')
	})

	it('keeps a value nothing names as it is', () => {
		expect(label(page({}), 'zaaktype', 'conduction-issue')).toBe('conduction-issue')
	})
})

describe('CnCellRenderer — a badge names its value', () => {
	const enumLabel = (property, value) => CnCellRenderer.computed.enumLabel.call({ property, value, cnTranslate: (text) => text })

	it('reads enumLabels first', () => {
		expect(enumLabel({ enumLabels: { active: 'Actief' } }, 'active')).toBe('Actief')
	})

	it('falls back to the oneOf title', () => {
		expect(enumLabel({ oneOf: [{ const: 'active', title: 'Active' }, { const: 'closed', title: 'Closed' }] }, 'active')).toBe('Active')
	})

	it('shows the raw value when nothing names it', () => {
		expect(enumLabel({ enum: ['active'] }, 'active')).toBe('active')
	})
})
