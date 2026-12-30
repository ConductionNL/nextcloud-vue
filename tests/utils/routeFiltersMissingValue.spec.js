/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A "no value" filter kept in the address (the facet sidebar's missing value,
 * a header filter's `filterEmpty`) is read back as `key_isnull=true`, the way
 * the list sends it, not as the literal marker.
 *
 * @spec openspec/specs/cn-data-table/spec.md#requirement-a-column-filter-can-ask-for-an-empty-value
 */
import { MISSING_VALUE } from '../../src/utils/facets.js'
import { resolveQueryFilters } from '../../src/utils/routeFilters.js'

describe('resolveQueryFilters and the missing-value marker', () => {
	it('turns the marker into key_isnull=true, as an array or on its own', () => {
		expect(resolveQueryFilters({ assignee: [MISSING_VALUE], status: 'open' }, {})).toEqual({ assignee_isnull: 'true', status: 'open' })
		expect(resolveQueryFilters({ assignee: MISSING_VALUE }, {})).toEqual({ assignee_isnull: 'true' })
	})

	it('leaves every other value as it was', () => {
		expect(resolveQueryFilters({ assignee: ['jan', 'maria'], _page: '2' }, {})).toEqual({ assignee: ['jan', 'maria'] })
	})
})
