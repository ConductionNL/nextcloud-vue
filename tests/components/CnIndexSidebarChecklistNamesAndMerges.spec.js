/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Board DqCasesSort's side panel: a user field reads names ('Pieter Jansen',
 * not 'pieter'), and the statuses of several case types that share a name
 * ('Ontvangen') are one row with their counts added, as the picker already
 * does (facetOptions).
 *
 * @spec openspec/specs/index-sidebar/spec.md#requirement-the-board-look-draws-a-short-filter-as-a-checkbox-list-with-counts
 */
jest.mock('../../src/utils/userDisplayName.js', () => ({ userDisplayName: (id) => ({ pieter: 'Pieter Jansen' })[id] || '' }))

import { mount } from '@vue/test-utils'
import CnIndexSidebar from '../../src/components/CnIndexSidebar/CnIndexSidebar.vue'
import { MERGED_SEPARATOR } from '../../src/utils/facets.js'

const schema = {
	properties: {
		assignee: { type: 'string', title: 'Assignee', referenceType: 'nextcloud-user', facetable: true },
		status: { type: 'string', title: 'Status', facetable: true },
		kind: { type: 'string', title: 'Kind', enum: ['callbackRequest', 'followUpTask'], 'x-enum-labels': { callbackRequest: 'Callback request', followUpTask: 'Follow-up task' }, facetable: true },
		priority: { type: 'string', title: 'Priority', enum: ['high', 'low'], 'x-enum-labels': { high: 'High', low: 'Low' }, facetable: true },
	},
}
const facetData = {
	assignee: { values: [{ value: 'pieter', label: 'pieter', count: 2 }, { value: 'hanna.bos', count: 1 }] },
	status: { values: [{ value: 's1', label: 'Ontvangen', count: 4 }, { value: 's2', label: 'In behandeling', count: 2 }, { value: 's3', label: 'Ontvangen', count: 1 }] },
	kind: { values: [{ value: 'callbackRequest', count: 18 }, { value: 'followUpTask', count: 1 }, { value: 'legacyKind', count: 2 }] },
	// OpenRegister answers a plain field's buckets with the value as their label.
	priority: { values: [{ value: 'high', label: 'high', count: 3 }, { value: 'urgentish', label: 'urgentish', count: 1 }] },
}

function mountSidebar(activeFilters = {}) {
	return mount(CnIndexSidebar, {
		props: { open: true, schema, facetData, activeFilters },
		global: {
			provide: { cnLook: 'board' },
			stubs: { NcAppSidebar: { template: '<div><slot /></div>' }, NcAppSidebarTab: { template: '<div><slot /></div>' }, NcSelect: true, NcTextField: true, NcCheckboxRadioSwitch: true },
		},
	})
}

function rowsOf(w, key) {
	return w.findAll(`[data-testid="cn-index-sidebar-checklist-${key}"] [data-testid="cn-index-sidebar-checklist-row"]`)
		.map((r) => [r.find('.cn-index-sidebar__checklist-label').text(), r.find('.cn-index-sidebar__checklist-count').text()])
}

describe('the board look\'s checklists name users and merge same-named values', () => {
	it('reads a user field by display name, the id while a name is unknown', () => {
		expect(rowsOf(mountSidebar(), 'assignee')).toEqual([['Pieter Jansen', '2'], ['hanna.bos', '1']])
	})

	it('reads an enum field by its schema labels, the value when the schema names none', () => {
		expect(rowsOf(mountSidebar(), 'kind')).toEqual([['Callback request', '18'], ['Follow-up task', '1'], ['legacyKind', '2']])
	})

	it('reads an enum field by its schema labels when the bucket\'s label only repeats the value', () => {
		expect(rowsOf(mountSidebar(), 'priority')).toEqual([['High', '3'], ['urgentish', '1']])
	})

	it('draws statuses that share a name as one row with their counts added', () => {
		expect(rowsOf(mountSidebar(), 'status')).toEqual([['Ontvangen', '5'], ['In behandeling', '2']])
	})

	it('ticks and sends every value of a merged row', async () => {
		const w = mountSidebar()
		const inputs = w.findAll('[data-testid="cn-index-sidebar-checklist-status"] input')
		await inputs[0].setValue(true)
		expect(w.emitted('filter-change').at(-1)[0]).toEqual({ key: 'status', values: [`s1${MERGED_SEPARATOR}s3`] })
		const ticked = mountSidebar({ status: [`s1${MERGED_SEPARATOR}s3`] })
		expect(ticked.findAll('[data-testid="cn-index-sidebar-checklist-status"] input')[0].element.checked).toBe(true)
	})
})
