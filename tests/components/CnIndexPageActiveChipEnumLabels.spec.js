/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An Active chip names a value by the schema's own words: "Zaaktype: conduction-issue"
 * and "Concept: false" read the property's `enumLabels` / `valueLabels`, and a boolean
 * reads Yes or No.
 *
 * @spec openspec/specs/active-filter-line-board-look/spec.md#requirement-an-active-chip-names-the-value-not-its-id
 */
jest.mock('@nextcloud/auth', () => ({ getCurrentUser: () => ({ uid: 'pieter', isAdmin: false }) }))
jest.mock('../../src/utils/groupAutocomplete.js', () => ({
	groupDisplayName: jest.fn(() => null),
	loadGroupDisplayName: jest.fn(() => Promise.resolve('')),
	searchNextcloudGroups: jest.fn(() => Promise.resolve([])),
	resolveNextcloudGroup: jest.fn(() => Promise.resolve({ id: 'x', label: 'X' })),
}))

import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

function page(properties) {
	return {
		filterLabels: {},
		refLabels: {},
		effectiveFacetData: {},
		effectiveSchema: { properties },
		cnTranslate: (text) => text,
		isGroupFilter: () => false,
		filterMenuFields: [],
		sidebar: null,
		sourceConfig: null,
	}
}

const label = (ctx, key, value) => CnIndexPage.methods.activeFilterValueLabel.call(ctx, key, value)

describe('CnIndexPage active chip value labels', () => {
	it('reads the property enumLabels', () => {
		const ctx = page({ status: { type: 'string', enumLabels: { active: 'Actief' } } })
		expect(label(ctx, 'status', 'active')).toBe('Actief')
	})

	it('reads the property valueLabels', () => {
		const ctx = page({ caseType: { type: 'string', valueLabels: { 'conduction-issue': 'Melding' } } })
		expect(label(ctx, 'caseType', 'conduction-issue')).toBe('Melding')
	})

	it('reads a boolean as Yes or No', () => {
		const ctx = page({ draft: { type: 'boolean' } })
		expect(label(ctx, 'draft', false)).toBe('No')
		expect(label(ctx, 'draft', 'true')).toBe('Yes')
	})

	it('leaves an unknown string value alone', () => {
		const ctx = page({ status: { type: 'string' } })
		expect(label(ctx, 'status', 'open')).toBe('open')
	})
})
