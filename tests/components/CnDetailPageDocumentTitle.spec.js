/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnDetailPage reports its record's display name for the tab title through
 * CnPageRenderer's `cnDocumentTitle`, and only there (REQ-PGT-002).
 *
 * @spec openspec/changes/page-titles-name-the-page/specs/page-titles/spec.md#requirement-a-detail-page-names-its-record-req-pgt-002
 */
import { mount } from '@vue/test-utils'
import CnDetailPage from '../../src/components/CnDetailPage/CnDetailPage.vue'

function storeWith(object) {
	return {
		objects: { 'reg-client': { 'id-1': object } },
		schemas: {},
		objectTypeRegistry: {},
		registerObjectType: jest.fn(),
		fetchObject: jest.fn(async () => null),
		fetchSchema: jest.fn(async () => null),
	}
}

const props = {
	title: 'Client',
	register: 'reg',
	schema: 'client',
	objectId: 'id-1',
	objectStore: storeWith({ name: 'Slagerij Van der Berg' }),
}

describe('CnDetailPage tab title', () => {
	beforeEach(() => {
		document.title = 'Pipelinq - Nextcloud'
	})

	it('reports the record name to the renderer and clears it when it unmounts', () => {
		const setRecord = jest.fn()
		const w = mount(CnDetailPage, { propsData: props, global: { provide: { cnDocumentTitle: { setRecord } } } })
		expect(setRecord).toHaveBeenLastCalledWith('Slagerij Van der Berg')

		w.unmount()
		expect(setRecord).toHaveBeenLastCalledWith('')
	})

	it('reports nothing while the record has no name yet', () => {
		const setRecord = jest.fn()
		mount(CnDetailPage, { propsData: { title: 'Client' }, global: { provide: { cnDocumentTitle: { setRecord } } } })
		expect(setRecord).toHaveBeenLastCalledWith('')
	})

	it('leaves the title alone outside a renderer', () => {
		const w = mount(CnDetailPage, { propsData: props })
		expect(document.title).toBe('Pipelinq - Nextcloud')
		w.unmount()
		expect(document.title).toBe('Pipelinq - Nextcloud')
	})
})
