/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A filter chip whose value is a token (`@myTeam`, `@me`) or an operator
 * (`IS NULL`) says it in words and looks nothing up: dossiq's Cases page
 * (assignee IS NULL, assignedGroup @myTeam) asked core/autocomplete for
 * "IS NULL" and "@myTeam", and cloud/groups for "@myTeam", on every load.
 *
 * @spec openspec/changes/filter-token-chip-words/specs/active-filter-line-board-look/spec.md#requirement-a-token-or-operator-filter-value-is-named-in-words
 */
jest.mock('@nextcloud/auth', () => ({ getCurrentUser: () => ({ uid: 'pieter', isAdmin: false }) }))
jest.mock('../../src/utils/userAutocomplete.js', () => ({
	resolveNextcloudUser: jest.fn(() => Promise.resolve({ id: 'x', label: 'X' })),
	searchNextcloudUsers: jest.fn(() => Promise.resolve([])),
	searchNextcloudGroups: jest.fn(() => Promise.resolve([])),
}))
jest.mock('../../src/utils/groupAutocomplete.js', () => ({
	groupDisplayName: jest.fn(() => null),
	loadGroupDisplayName: jest.fn(() => Promise.resolve('')),
	searchNextcloudGroups: jest.fn(() => Promise.resolve([])),
	resolveNextcloudGroup: jest.fn(() => Promise.resolve({ id: 'x', label: 'X' })),
}))

import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'
import { resolveNextcloudUser } from '../../src/utils/userAutocomplete.js'
import { groupDisplayName, loadGroupDisplayName } from '../../src/utils/groupAutocomplete.js'
import { filterTokenWords, isFilterToken } from '../../src/utils/filterTokenWords.js'

/**
 * A page context with a user and a group reference filter.
 *
 * @param {object} filterLabels The page's filterLabels.
 * @return {object} The context.
 */
function page(filterLabels = {}) {
	return {
		filterLabels,
		refLabels: {},
		effectiveFacetData: {},
		effectiveSchema: {
			properties: {
				assignee: { type: 'string', referenceType: 'nextcloud-user' },
				assignedGroup: { type: 'string', referenceType: 'nextcloud-group' },
			},
		},
		cnTranslate: (text) => text,
		isGroupFilter: (key) => key === 'assignedGroup',
		sidebar: null,
		sourceConfig: null,
	}
}

const label = (ctx, key, value) => CnIndexPage.methods.activeFilterValueLabel.call(ctx, key, value)

beforeEach(() => {
	jest.clearAllMocks()
})

describe('filterTokenWords', () => {
	it('says the tokens and operators in words', () => {
		expect(filterTokenWords('@me')).toBe('me')
		expect(filterTokenWords('@myTeam')).toBe('my team')
		expect(filterTokenWords('IS NULL')).toBe('not set')
		expect(filterTokenWords('is null')).toBe('not set')
		expect(filterTokenWords('IS NOT NULL')).toBe('set')
	})

	it('answers null for any other value', () => {
		expect(filterTokenWords('pieter')).toBeNull()
		expect(filterTokenWords('@today')).toBeNull()
		expect(filterTokenWords('')).toBeNull()
		expect(filterTokenWords(null)).toBeNull()
		expect(filterTokenWords('NULL')).toBeNull()
	})

	it('knows a token or operator from an id', () => {
		expect(isFilterToken('@today')).toBe(true)
		expect(isFilterToken('IS NOT NULL')).toBe(true)
		expect(isFilterToken('pieter')).toBe(false)
		expect(isFilterToken('dossiq-sociaal-domein')).toBe(false)
	})
})

describe('CnIndexPage activeFilterValueLabel, tokens and operators', () => {
	it('names an unassigned user filter "not set" without a user lookup', () => {
		expect(label(page(), 'assignee', 'IS NULL')).toBe('not set')
		expect(resolveNextcloudUser).not.toHaveBeenCalled()
	})

	it('names @myTeam and @me in words without a group or user lookup', () => {
		expect(label(page(), 'assignedGroup', '@myTeam')).toBe('my team')
		expect(label(page(), 'assignee', '@me')).toBe('me')
		expect(loadGroupDisplayName).not.toHaveBeenCalled()
		expect(groupDisplayName).not.toHaveBeenCalled()
		expect(resolveNextcloudUser).not.toHaveBeenCalled()
	})

	it('keeps an unknown token as written, still without a lookup', () => {
		expect(label(page(), 'assignedGroup', '@resolve:owner')).toBe('@resolve:owner')
		expect(label(page(), 'assignee', '@me.email')).toBe('@me.email')
		expect(loadGroupDisplayName).not.toHaveBeenCalled()
		expect(resolveNextcloudUser).not.toHaveBeenCalled()
	})

	it('still looks a real group id up, and a page label still wins over the words', () => {
		expect(label(page(), 'assignedGroup', 'vergunningen')).toBe('vergunningen')
		expect(loadGroupDisplayName).toHaveBeenCalledWith('vergunningen')
		expect(label(page({ assignee: { values: { 'IS NULL': 'Nobody yet' } } }), 'assignee', 'IS NULL')).toBe('Nobody yet')
	})
})
