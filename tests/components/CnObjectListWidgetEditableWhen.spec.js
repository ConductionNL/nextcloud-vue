/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `content.editableWhen` locks a list by the record it sits on (pipelinq: the
 * lines of a sent quote): no Add, no Edit, Delete or reorder, and
 * `lockedNote` says why.
 */
import { flushPromises, shallowMount } from '@vue/test-utils'
import { ref } from 'vue'

const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a), delete: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (u, p) => u.replace('{register}', p?.register).replace('{schema}', p?.schema) }))

const CnObjectListWidget = require('../../src/components/CnObjectListWidget/CnObjectListWidget.vue').default

const NL = { 'This quote is sent and cannot be edited.': 'Deze offerte is verzonden en kan niet meer worden gewijzigd.' }

/**
 * Mount the lines list on a quote page.
 *
 * @param {object|null} record The page record.
 * @return {object} The wrapper.
 */
function mountList(record) {
	return shallowMount(CnObjectListWidget, {
		props: {
			content: {
				register: 'pipelinq',
				schema: 'salesQuoteLine',
				filter: { quote: '@objectId' },
				editable: true,
				deletable: true,
				reorder: { field: 'sortOrder' },
				addActions: [{ label: 'Add own line', createDefaults: { kind: 'own' } }],
				editableWhen: { field: 'status', op: 'eq', value: 'draft' },
				lockedNote: 'This quote is sent and cannot be edited.',
			},
		},
		global: {
			provide: {
				cnObjectContext: ref({ objectId: 'q-1', object: record }),
				cnTranslate: (key) => NL[key] ?? key,
			},
			stubs: { CnDataTable: true, CnFormDialog: true, CnPagination: true, CnWidgetEmptyState: true },
		},
	})
}

describe('CnObjectListWidget — content.editableWhen', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		mockGet.mockResolvedValue({ data: { results: [{ id: 'l1', sortOrder: 1 }], total: 1 } })
	})

	it('offers Add, the extra adds, Edit, Delete and reorder while the condition holds', async () => {
		const wrapper = mountList({ id: 'q-1', status: 'draft' })
		await flushPromises()
		expect(wrapper.vm.listLocked).toBe(false)
		expect(wrapper.vm.allowCreate).toBe(true)
		expect(wrapper.vm.reorderField).toBe('sortOrder')
		expect(wrapper.vm.mappedRowActions.map((a) => a.label)).toEqual(expect.arrayContaining(['Edit', 'Delete', 'Move up']))
		expect(wrapper.find('[data-testid="cn-object-list-widget-hidden-note"]').exists()).toBe(false)
	})

	it('locks the list where it fails, and says why', async () => {
		const wrapper = mountList({ id: 'q-1', status: 'sent' })
		await flushPromises()
		expect(wrapper.vm.listLocked).toBe(true)
		expect(wrapper.vm.allowCreate).toBe(false)
		expect(wrapper.vm.reorderField).toBe('')
		expect(wrapper.vm.mappedRowActions).toEqual([])
		expect(wrapper.find('.cn-object-list-widget__add').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-object-list-widget-hidden-note"]').text()).toBe('Deze offerte is verzonden en kan niet meer worden gewijzigd.')
		await wrapper.vm.openCreate()
		await wrapper.vm.openEdit({ id: 'l1' })
		expect(wrapper.vm.showCreate).toBe(false)
		expect(wrapper.vm.editingRow).toBe(null)
	})

	it('stays locked without a note while the record loads', async () => {
		const wrapper = mountList(null)
		await flushPromises()
		expect(wrapper.vm.allowCreate).toBe(false)
		expect(wrapper.find('[data-testid="cn-object-list-widget-hidden-note"]').exists()).toBe(false)
	})
})
