/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Given an index column on a computed field (a severity band), when a quick
 * filter on that column is chosen, the list narrows on the computed value.
 *
 * @spec openspec/changes/computed-fields-and-buckets/specs/computed-fields/spec.md
 */
import { shallowMount } from '@vue/test-utils'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const schema = { slug: 'incident', title: 'Incident', properties: { title: { type: 'string' }, score: { type: 'number' } } }
const OBJECTS = [
	{ id: 'a', title: 'Outage', score: 9 },
	{ id: 'b', title: 'Typo', score: 1 },
	{ id: 'c', title: 'Slow page', score: 5 },
]
const severity = { key: 'severity', label: 'Severity', compute: { kind: 'band', field: 'score', bands: [{ min: 8, label: 'High' }, { min: 4, label: 'Medium' }, { label: 'Low' }] } }

function mountPage(props = {}) {
	return shallowMount(CnIndexPage, {
		props: {
			schema,
			columns: ['title', severity],
			objects: OBJECTS,
			viewMode: 'table',
			quickFilters: [
				{ label: 'All', default: true },
				{ label: 'High', computed: { column: 'severity', value: 'High' } },
				{ label: 'Not low', computed: { column: 'severity', value: ['High', 'Medium'] } },
			],
			...props,
		},
	})
}

describe('CnIndexPage quick filter on a computed column', () => {
	it('shows every row on the default chip', async () => {
		const w = mountPage()
		await flush()
		expect(w.vm.displayObjects.map((o) => o.id)).toEqual(['a', 'b', 'c'])
	})

	it('narrows to the rows whose computed value matches the chosen chip', async () => {
		const w = mountPage()
		await flush()
		w.vm.onQuickFilterChange(1)
		await flush()
		expect(w.vm.displayObjects.map((o) => o.id)).toEqual(['a'])
		w.vm.onQuickFilterChange(2)
		await flush()
		expect(w.vm.displayObjects.map((o) => o.id)).toEqual(['a', 'c'])
	})

	it('ignores a chip naming a column without compute', async () => {
		const w = mountPage({ quickFilters: [{ label: 'All', default: true }, { label: 'Odd', computed: { column: 'title', value: 'Typo' } }] })
		await flush()
		w.vm.onQuickFilterChange(1)
		await flush()
		expect(w.vm.displayObjects.map((o) => o.id)).toEqual(['a', 'b', 'c'])
	})
})
