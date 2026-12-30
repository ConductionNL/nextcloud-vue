/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An index page with `dateBuckets` hands its date buckets to the table
 * (nextcloud-vue#3782).
 *
 * @spec openspec/changes/computed-fields-and-buckets/specs/computed-fields/spec.md#requirement-an-index-can-group-rows-into-buckets
 */
import { shallowMount } from '@vue/test-utils'
import CnDataTable from '../../src/components/CnDataTable/CnDataTable.vue'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const schema = {
	slug: 'task',
	title: 'Task',
	properties: { title: { type: 'string', title: 'Title' }, due: { type: 'string', title: 'Due' } },
}
const GROUP_BY = { field: 'due', buckets: [{ key: 'overdue', label: 'Overdue', before: 0 }, { key: 'later', label: 'Later' }] }

function mountPage(props = {}) {
	return shallowMount(CnIndexPage, {
		props: { schema, columns: ['title', 'due'], objects: [{ id: 'a', title: 'A', due: '2020-01-01' }], viewMode: 'table', ...props },
	})
}

describe('CnIndexPage dateBuckets', () => {
	it('forwards dateBuckets to the table', async () => {
		const w = mountPage({ dateBuckets: GROUP_BY })
		await flush()
		expect(w.findComponent(CnDataTable).props('dateBuckets')).toEqual(GROUP_BY)
	})

	it('leaves the table without buckets by default', async () => {
		const w = mountPage()
		await flush()
		expect(w.findComponent(CnDataTable).props('dateBuckets')).toBeNull()
	})
})
