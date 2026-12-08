/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * dossiq#6610: the count line said "sorted by deadline" whatever the order.
 * `{sort}` names the order the list has now.
 */
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

const OPTIONS = [
	{ value: 'deadline', label: 'Deadline', keys: [{ key: 'deadline', order: 'asc' }] },
	{ value: 'received', label: 'Received', keys: [{ key: 'received', order: 'desc' }] },
]

function sortText(ctx) {
	return CnIndexPage.computed.sortText.call({
		sidebarSortOptions: OPTIONS,
		sortSource: { value: '' },
		currentSortKeys: [],
		tableColumns: [],
		cnTranslate: (k) => k,
		...ctx,
	})
}

describe('{sort} in the count line (dossiq#6610)', () => {
	it('names the chosen Sort option', () => {
		expect(sortText({ sortSource: { value: 'received' } })).toBe('Received')
	})

	it('names the option whose first key leads the current order', () => {
		expect(sortText({ currentSortKeys: [{ key: 'deadline', order: 'asc' }] })).toBe('Deadline')
	})

	it('falls back to the column label, then nothing', () => {
		expect(sortText({ sidebarSortOptions: [], currentSortKeys: [{ key: 'title', order: 'asc' }], tableColumns: [{ key: 'title', label: 'Subject' }] })).toBe('Subject')
		expect(sortText({})).toBe('')
	})

	it('fills {sort} in a count line template', () => {
		const vm = {
			cnTranslate: (k) => k,
			sourceTerm: '',
			appliedViewConditionsText: '',
			sortText: 'Received',
			countValueToken: (token) => token,
		}
		// fillCountText is module-private; headerDescriptionBase drives it.
		const line = CnIndexPage.computed.headerDescriptionBase.call({
			...vm,
			effectivePagination: { total: 14 },
			countTextFiltered: '{shown} of {total} · sorted by {sort}',
			listIsNarrowed: true,
			effectiveObjects: new Array(4),
		})
		expect(line).toBe('4 of 14 · sorted by Received')
	})
})
