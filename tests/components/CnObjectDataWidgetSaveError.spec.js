/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A refused inline save says why: under the field the refusal names (dossiq
 * CDV-10a, an emptied case title answered 400 minLength), else as one line
 * under the grid. A later good save or Discard clears it.
 */
import { shallowMount } from '@vue/test-utils'
import CnObjectDataWidget from '../../src/components/CnObjectDataWidget/CnObjectDataWidget.vue'

const SCHEMA = { properties: { title: { type: 'string' }, status: { type: 'string' } } }

function mountWidget(store) {
	return shallowMount(CnObjectDataWidget, {
		propsData: { schema: SCHEMA, objectData: { id: '1', title: 'Old', status: 'open' }, objectType: 'thing', store },
		stubs: { CnWidgetWrapper: { template: '<div><slot name="action-items" /><slot /></div>' }, CnFormDialog: true, CnObjectMetadataModal: true },
		mocks: { t: (_app, s) => s },
	})
}

describe('CnObjectDataWidget: a refused save', () => {
	it('shows the refusal under the field it names, and Discard clears it', async () => {
		const store = { saveObject: jest.fn(async () => null), getError: jest.fn(() => ({ status: 400, message: 'Validation failed', fields: { title: 'Titel is verplicht' } })) }
		const w = mountWidget(store)
		w.vm.dirtyFields = { title: '' }
		await w.vm.save()
		await w.vm.$nextTick()
		expect(w.find('[data-testid="cn-object-data-field-error-title"]').text()).toBe('Titel is verplicht')
		expect(w.find('[data-testid="cn-object-data-widget-save-error"]').exists()).toBe(false)
		expect(w.emitted('save-error')).toBeTruthy()
		w.vm.discard()
		await w.vm.$nextTick()
		expect(w.find('[data-testid="cn-object-data-field-error-title"]').exists()).toBe(false)
	})

	it('shows a refusal that names no shown field as one line, and a good save clears it', async () => {
		const saveObject = jest.fn(async () => null)
		const store = { saveObject, getError: jest.fn(() => ({ status: 403, message: 'You do not have permission to perform this action', fields: null })) }
		const w = mountWidget(store)
		w.vm.dirtyFields = { status: 'done' }
		await w.vm.save()
		await w.vm.$nextTick()
		expect(w.find('[data-testid="cn-object-data-widget-save-error"]').text()).toBe('You do not have permission to perform this action')
		saveObject.mockResolvedValue({ id: '1', title: 'Old', status: 'done' })
		w.vm.dirtyFields = { status: 'done' }
		await w.vm.save()
		await w.vm.$nextTick()
		expect(w.find('[data-testid="cn-object-data-widget-save-error"]').exists()).toBe(false)
	})
})
