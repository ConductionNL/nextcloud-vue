/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A source-picker index page's bulk edit offers the picked schema's settable
 * fields, and a declared bulk dialog receives the pick in its props.
 */
import { mount } from '@vue/test-utils'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

jest.mock('@nextcloud/dialogs', () => ({ showSuccess: jest.fn(), showError: jest.fn() }))

const SCHEMA = {
	title: 'Item',
	properties: {
		status: { type: 'string', enum: ['open', 'closed'], order: 1 },
		id: { type: 'string', format: 'uuid' },
		tags: { type: 'array' },
	},
}

function mountPage(props) {
	return mount(CnIndexPage, {
		propsData: {
			title: 'Items',
			schema: SCHEMA,
			objects: [{ id: 'row-7', status: 'open' }],
			pagination: { page: 1, pages: 1, total: 1, limit: 20 },
			...props,
		},
		global: {
			provide: { cnLook: 'board', cnTranslate: (key) => key },
			mocks: { $router: { push: jest.fn() }, $route: { query: {}, name: 'Items' } },
			stubs: { CnActionsBar: true, CnSavedViewsControl: true, CnBuildiqEditButton: true },
		},
	})
}

describe('CnIndexPage on a source-picker page', () => {
	it('bulkEdit fields "schema" offers the schema\'s settable fields', () => {
		const w = mountPage({ bulkEdit: { fields: 'schema' } })
		expect(w.vm.bulkEditFields).toEqual(['status'])
	})

	it('a fixed bulkEdit.fields list still wins as declared', () => {
		const w = mountPage({ bulkEdit: { fields: ['status', 'id'] } })
		expect(w.vm.bulkEditFields).toEqual(['status', 'id'])
	})

	it('a declared bulk dialog gets bulkModalProps under its own props', () => {
		const w = mountPage({ bulkModalProps: { register: 'crm', schema: 'item' } })
		w.vm.openBulkModal({ id: 'recompute', target: 'BulkRecompute', props: { schema: 'own' } }, ['row-7'], 1)
		const [event] = w.emitted('open-modal')
		expect(event[0]).toEqual({
			target: 'BulkRecompute',
			props: { selectedIds: ['row-7'], count: 1, register: 'crm', schema: 'own' },
		})
	})

	it('without bulkModalProps the dialog gets the selection only', () => {
		const w = mountPage({})
		w.vm.openBulkModal({ id: 'recompute', target: 'BulkRecompute' }, ['row-7'], 1)
		expect(w.emitted('open-modal')[0][0].props).toEqual({ selectedIds: ['row-7'], count: 1 })
	})
})
