/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A column's passage draws under the value with the term marked (DqZoekresultaten, dossiq#6607).
 *
 * @spec openspec/specs/search-content-passage/spec.md#requirement-a-search-kind-can-find-its-records-by-the-text-of-their-files
 */
import CnDataTable from '../../src/components/CnDataTable/CnDataTable.vue'

const parts = (row, col) => CnDataTable.methods.passageParts.call({ getCellValue: (r, key) => r[key] }, row, col)
const col = { key: 'title', passage: 'passage', passageTerm: 'passageTerm' }

describe('CnDataTable passageParts', () => {
	it('marks every occurrence of the term, any case', () => {
		expect(parts({ passage: 'de Lindelaan en de lindelaan.', passageTerm: 'Lindelaan' }, col)).toEqual([
			{ text: 'de ', hit: false },
			{ text: 'Lindelaan', hit: true },
			{ text: ' en de ', hit: false },
			{ text: 'lindelaan', hit: true },
			{ text: '.', hit: false },
		])
	})

	it('draws the passage plain without a term, and nothing without a passage', () => {
		expect(parts({ passage: 'tekst', passageTerm: '' }, col)).toEqual([{ text: 'tekst', hit: false }])
		expect(parts({ passage: '' }, col)).toEqual([])
	})
})
