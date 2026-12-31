/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `content.filterChips`: All plus one chip per declared condition, each with
 * the number of loaded rows it holds for; picking one narrows the rows
 * (stackiq board SkStandards: "Alle 38, Geverifieerd 15, Geclaimd 23").
 */
import CnObjectListWidget from '../../src/components/CnObjectListWidget/CnObjectListWidget.vue'

const computed = CnObjectListWidget.computed

const VERIFIED = { all: [{ field: 'verifiedBy', op: 'notEmpty' }, { field: 'result', op: 'neq', value: 'does-not-meet' }] }
const CLAIMED = { all: [{ field: 'verifiedBy', op: 'empty' }, { field: 'result', op: 'neq', value: 'does-not-meet' }] }

const ROWS = [
	{ id: 'a', verifiedBy: 'L. de Koning', result: 'meets' },
	{ id: 'b', verifiedBy: '', result: 'meets' },
	{ id: 'c', verifiedBy: null, result: 'meets' },
	{ id: 'd', verifiedBy: 'A. Bakker', result: 'does-not-meet' },
]

/**
 * A fake component with the computed chain wired the way Vue would.
 *
 * @param {object} content The list content.
 * @param {string} selected The picked chip id.
 * @return {object}
 */
function component(content, selected = '') {
	const vm = { content, visibleRows: ROWS, rows: ROWS, filterChipSelected: selected, facetSelected: [], loading: false, cnTranslate: (k) => `T:${k}` }
	for (const name of ['filterChipEntries', 'filterChipOptions', 'filterChipsLabel', 'filterChipCondition', 'facetedRows', 'showNoFacetMatchState']) {
		Object.defineProperty(vm, name, { get: () => computed[name].call(vm) })
	}
	return vm
}

const CONTENT = {
	filterChips: {
		label: 'Support',
		allLabel: 'All',
		chips: [
			{ id: 'verified', label: 'Verified', when: VERIFIED },
			{ id: 'claimed', label: 'Claimed', when: CLAIMED },
		],
	},
}

describe('CnObjectListWidget filterChips', () => {
	it('draws All and every chip with its count, labels translated', () => {
		expect(component(CONTENT).filterChipOptions).toEqual([
			{ id: '', label: 'T:All', count: 4 },
			{ id: 'verified', label: 'T:Verified', count: 1 },
			{ id: 'claimed', label: 'T:Claimed', count: 2 },
		])
		expect(component(CONTENT).filterChipsLabel).toBe('T:Support')
	})

	it('narrows the rendered rows to the picked chip', () => {
		expect(component(CONTENT, 'claimed').facetedRows.map((r) => r.id)).toEqual(['b', 'c'])
		expect(component(CONTENT, 'verified').facetedRows.map((r) => r.id)).toEqual(['a'])
		expect(component(CONTENT, '').facetedRows).toHaveLength(4)
	})

	it('shows every row when the picked chip is no longer declared', () => {
		expect(component(CONTENT, 'gone').facetedRows).toHaveLength(4)
	})

	it('draws nothing without chips, and skips an entry without a condition', () => {
		expect(component({}).filterChipOptions).toEqual([])
		const partial = { filterChips: { chips: [{ id: 'x', label: 'X' }, { id: 'verified', label: 'Verified', when: VERIFIED }] } }
		expect(component(partial).filterChipOptions.map((c) => c.id)).toEqual(['', 'verified'])
	})

	it('offers the clear-filter state when a chip matches no row', () => {
		const none = { filterChips: { chips: [{ id: 'none', label: 'None', when: { field: 'result', op: 'eq', value: 'unknown' } }] } }
		expect(component(none, 'none').showNoFacetMatchState).toBe(true)
		expect(component(none, '').showNoFacetMatchState).toBe(false)
	})

	it('clears the picked chip with the facet', () => {
		const vm = { facetSelected: ['x'], filterChipSelected: 'claimed' }
		CnObjectListWidget.methods.clearFacet.call(vm)
		expect(vm.filterChipSelected).toBe('')
		expect(vm.facetSelected).toEqual([])
	})
})
