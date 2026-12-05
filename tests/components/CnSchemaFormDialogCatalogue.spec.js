/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The Catalogue tab of CnSchemaFormDialog (OpenRegister change
 * modelling-type-catalogue-metadata 4.1): it is there only with a
 * vocabulary, it writes the classification and the catalogue block, and an
 * emptied block saves as none.
 */
import { mount } from '@vue/test-utils'
import CnSchemaCatalogueTab from '../../src/components/CnSchemaFormDialog/CnSchemaCatalogueTab.vue'
import CnSchemaFormDialog from '../../src/components/CnSchemaFormDialog/CnSchemaFormDialog.vue'
import { compactCatalogue } from '../../src/components/CnSchemaFormDialog/schemaCatalogue.js'

const vocabulary = {
	classifications: [{ id: 'open', label: 'Open' }, { id: 'internal', label: 'Internal' }],
	updateFrequencies: [{ id: 'daily', label: 'Daily' }],
}

describe('CnSchemaFormDialog catalogue', () => {
	it('shows the Catalogue tab only when the app passes a vocabulary', () => {
		const ids = (vocab) => CnSchemaFormDialog.computed.dialogTabs.call({ catalogueVocabulary: vocab }).map((tab) => tab.id)
		expect(ids(null)).toEqual(['properties', 'configuration', 'security'])
		expect(ids(vocabulary)).toEqual(['properties', 'configuration', 'security', 'catalogue'])
	})

	it('writes the classification and the catalogue fields on the schema', () => {
		const schemaItem = { title: 'Meldingen' }
		const wrapper = mount(CnSchemaCatalogueTab, {
			props: { schemaItem, vocabulary },
			global: { stubs: { NcSelect: true, NcTextField: true } },
		})

		wrapper.vm.setClassification({ id: 'internal', label: 'Internal' })
		wrapper.vm.setField('updateFrequency', 'daily')
		wrapper.vm.setPart('contact', 'email', 'data@voorbeeld.nl')
		wrapper.vm.setField('labels', wrapper.vm.labelsFrom(' meldingen, , openbare-ruimte '))

		expect(schemaItem.classification).toBe('internal')
		expect(schemaItem.catalogue).toEqual({
			updateFrequency: 'daily',
			contact: { email: 'data@voorbeeld.nl' },
			labels: ['meldingen', 'openbare-ruimte'],
		})

		wrapper.vm.setClassification(null)
		expect(schemaItem.classification).toBeNull()
	})

	it('saves an emptied catalogue block as none', () => {
		expect(compactCatalogue({ contact: { name: '', email: '' }, labels: [], sourceSystem: '' })).toBeNull()
		expect(compactCatalogue({ maintainer: { organisation: 'Gemeente', department: '' } })).toEqual({ maintainer: { organisation: 'Gemeente' } })
		expect(compactCatalogue(null)).toBeNull()
	})
})
