// SPDX-License-Identifier: EUPL-1.2
// Copyright (C) 2026 Conduction B.V.
//
// The Catalogue tab of the schema dialog (openregister
// modelling-type-catalogue-metadata 4.1): the classification and update
// frequency selects read the vocabulary OpenRegister passes, the text fields
// write into the catalogue block, and the dialog sends neither field for a
// schema that never had them.

import { mount } from '@vue/test-utils'
import CnSchemaCatalogueTab from '../../src/components/CnSchemaFormDialog/CnSchemaCatalogueTab.vue'
import CnSchemaFormDialog from '../../src/components/CnSchemaFormDialog/CnSchemaFormDialog.vue'

const stubs = { NcSelect: true, NcTextField: true }

/**
 * Mount the tab on a schema item.
 *
 * @param {object} schemaItem The schema.
 * @param {object} props Extra props.
 * @return {object} The wrapper.
 */
function mountTab(schemaItem, props = {}) {
	return mount(CnSchemaCatalogueTab, {
		props: { schemaItem, ...props },
		global: { stubs },
	})
}

/**
 * Find a stubbed select or text field by its label.
 *
 * @param {object} wrapper The mounted tab.
 * @param {string} name The component name.
 * @param {string} label The label (inputlabel for a select).
 * @return {object|undefined} The stub.
 */
function control(wrapper, name, label) {
	return wrapper.findAllComponents({ name })
		.find((c) => (c.attributes('inputlabel') || c.attributes('label')) === label)
}

describe('CnSchemaCatalogueTab', () => {
	it('offers the four classifications with readable labels and shows the current one', () => {
		const wrapper = mountTab({ classification: 'internal' })
		expect(control(wrapper, 'NcSelect', 'Classification')).toBeTruthy()
		expect(wrapper.vm.classificationChoices.map((o) => o.id)).toEqual(['open', 'internal', 'confidential', 'strictly-confidential'])
		expect(wrapper.vm.classificationChoices[0].label).toBe('Public')
		expect(wrapper.vm.selectedClassification).toEqual({ id: 'internal', label: 'Internal' })
	})

	it('reads the vocabulary OpenRegister passes', () => {
		const wrapper = mountTab({}, {
			classificationOptions: ['open', { id: 'internal', label: 'Intern gebruik' }],
			updateFrequencyOptions: ['daily'],
		})
		expect(wrapper.vm.classificationChoices)
			.toEqual([{ id: 'open', label: 'Public' }, { id: 'internal', label: 'Intern gebruik' }])
		expect(wrapper.vm.frequencyChoices)
			.toEqual([{ id: 'daily', label: 'Daily' }])
	})

	it('writes the classification and the catalogue fields onto the schema', async () => {
		const schema = {}
		const wrapper = mountTab(schema)
		control(wrapper, 'NcSelect', 'Classification').vm.$emit('update:modelValue', { id: 'confidential', label: 'Confidential' })
		control(wrapper, 'NcTextField', 'Department').vm.$emit('update:modelValue', 'Openbare ruimte')
		control(wrapper, 'NcTextField', 'Contact e-mail').vm.$emit('update:modelValue', 'pieter@example.org')
		control(wrapper, 'NcSelect', 'Update frequency').vm.$emit('update:modelValue', { id: 'daily', label: 'Daily' })
		control(wrapper, 'NcTextField', 'Labels, separated by commas').vm.$emit('update:modelValue', 'meldingen, buiten ,')
		await wrapper.vm.$nextTick()

		expect(schema.classification).toBe('confidential')
		expect(schema.catalogue).toEqual({
			maintainer: { department: 'Openbare ruimte' },
			contact: { email: 'pieter@example.org' },
			updateFrequency: 'daily',
			labels: ['meldingen', 'buiten'],
		})
		// The typed text is kept as typed, so a trailing comma survives.
		expect(control(wrapper, 'NcTextField', 'Labels, separated by commas').attributes('modelvalue')).toBe('meldingen, buiten ,')
	})

	it('clears the classification', () => {
		const schema = { classification: 'open' }
		const wrapper = mountTab(schema)
		control(wrapper, 'NcSelect', 'Classification').vm.$emit('update:modelValue', null)
		expect(schema.classification).toBeNull()
	})
})

describe('CnSchemaFormDialog catalogue payload', () => {
	/**
	 * Mount the dialog shallowly and confirm.
	 *
	 * @param {object|null} item The edited schema.
	 * @param {Function} edit Changes the dialog's schemaItem before confirm.
	 * @return {object} The emitted payload.
	 */
	function confirm(item, edit = () => {}) {
		const wrapper = mount(CnSchemaFormDialog, {
			props: { item },
			shallow: true,
		})
		edit(wrapper.vm.schemaItem, wrapper.vm)
		wrapper.vm.handleConfirm()
		return wrapper.emitted('confirm')[0][0]
	}

	it('has a Catalogue tab', () => {
		const wrapper = mount(CnSchemaFormDialog, { props: { item: null }, shallow: true })
		expect(wrapper.vm.dialogTabs.map((tab) => tab.id)).toContain('catalogue')
	})

	it('sends neither field for a schema that never had them', () => {
		const payload = confirm({ id: 1, title: 'Meldingen', properties: {} }, (schema) => {
			schema.catalogue = { maintainer: { organisation: ' ' }, labels: [] }
			schema.classification = null
		})
		expect('catalogue' in payload).toBe(false)
		expect('classification' in payload).toBe(false)
	})

	it('sends null to clear fields the schema had', () => {
		const payload = confirm({ id: 1, title: 'Meldingen', properties: {}, classification: 'internal', catalogue: { sourceSystem: 'Meldingen-app' } }, (schema) => {
			schema.classification = null
			schema.catalogue.sourceSystem = ''
		})
		expect(payload.classification).toBeNull()
		expect(payload.catalogue).toBeNull()
	})

	it('keeps filled fields and drops the empty ones inside the block', () => {
		const payload = confirm({ id: 1, title: 'Meldingen', properties: {} }, (schema) => {
			schema.classification = 'internal'
			schema.catalogue = { maintainer: { organisation: 'Zuiddrecht', department: '' }, contact: { name: '' }, sourceSystem: 'Meldingen-app' }
		})
		expect(payload.classification).toBe('internal')
		expect(payload.catalogue).toEqual({ maintainer: { organisation: 'Zuiddrecht' }, sourceSystem: 'Meldingen-app' })
	})
})
