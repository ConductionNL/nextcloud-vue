/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The fields a chosen record adds can open a section of their own, named
 * after that record, with a line saying where they come from (dossiq#5326:
 * "Details of the Woo-verzoek" under the general case fields).
 *
 * @spec openspec/specs/extends-form-section/spec.md#requirement-a-chosen-records-fields-can-open-a-section-named-after-it
 */

import { mount } from '@vue/test-utils'
import CnFormDialog from '@/components/CnFormDialog/CnFormDialog.vue'
import { useObjectStore } from '@/store/useObjectStore.js'
import { DYNAMIC_KEY_PREFIX } from '@/utils/dynamicProperties.js'

jest.mock('@/store/useObjectStore.js', () => ({
	__esModule: true,
	useObjectStore: jest.fn(),
}))

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const stubs = {
	NcDialog: { template: '<div><slot /><slot name="actions" /></div>' },
	NcButton: { template: '<button><slot /></button>' },
	NcNoteCard: true,
	NcLoadingIcon: true,
	NcTextField: true,
	NcSelect: true,
	NcCheckboxRadioSwitch: true,
	CnResourceSelect: true,
	CnFieldHelper: true,
	CnJsonViewer: true,
}

const SECTION = {
	heading: 'Details of the {label}',
	fallback: 'Details of the case type',
	note: 'These fields come from the case type. Another case type asks other fields.',
}

/**
 * A case schema whose case type picker adds the type's questions.
 *
 * @param {object|undefined} section The declaration's `section`, or none.
 * @return {object} The schema.
 */
function caseSchema(section) {
	return {
		title: 'Case',
		properties: {
			caseType: {
				type: 'string',
				title: 'Case type',
				$ref: 'caseType',
				order: 1,
				'x-openregister-extends-form': {
					definitions: { schema: 'propertyDefinition', filter: { caseType: '$value' } },
					values: { mode: 'array', arrayKey: 'properties', definitionRef: 'propertyDefinition', nameKey: 'name', valueKey: 'value' },
					...(section ? { section } : {}),
				},
			},
			title: { type: 'string', title: 'Title', order: 2 },
		},
	}
}

const caseTypes = {
	'ct-woo': { id: 'ct-woo', title: 'Woo-verzoek' },
	'ct-wmo': { id: 'ct-wmo', title: 'Wmo-melding' },
}

/**
 * A store answering the definitions per case type and each case type by id.
 *
 * @return {object} The store mock.
 */
function mockStore() {
	const store = {
		fetchCollectionForOptions: jest.fn((type, params) => Promise.resolve(type === 'dossiq/propertyDefinition'
			? [{ id: `def-${params.caseType}`, name: params.caseType === 'ct-woo' ? 'Onderwerp' : 'Hulpvraag', propertyType: 'string' }]
			: [])),
		createObjectTypeSlug: (register, schema) => `${register}/${schema}`,
		registerObjectType: jest.fn(),
		objectTypeRegistry: {},
		fetchObject: jest.fn((slug, id) => Promise.resolve(caseTypes[id] || null)),
	}
	useObjectStore.mockReturnValue(store)
	return store
}

/**
 * Mount the form and choose a case type.
 *
 * @param {object|undefined} section The declaration's `section`.
 * @param {string|object} caseType The picker's value.
 * @return {Promise<object>} The wrapper.
 */
async function formWith(section, caseType) {
	const wrapper = mount(CnFormDialog, { propsData: { schema: caseSchema(section), item: null, register: 'dossiq' }, stubs })
	await flush()
	wrapper.vm.formData.caseType = caseType
	await flush()
	await flush()
	return wrapper
}

describe('CnFormDialog extends-form section', () => {
	beforeEach(() => useObjectStore.mockReset())

	it('opens a section named after the chosen record, with its note', async () => {
		mockStore()
		const wrapper = await formWith(SECTION, 'ct-woo')

		expect(wrapper.vm.sectionStarts).toEqual({ [`${DYNAMIC_KEY_PREFIX}def-ct-woo`]: 'Details of the Woo-verzoek' })
		expect(wrapper.find('[data-testid="cn-form-dialog-section"]').text()).toBe('Details of the Woo-verzoek')
		expect(wrapper.find('[data-testid="cn-form-dialog-section-note"]').text()).toBe(SECTION.note)
	})

	it('renames the section and replaces its fields when another record is chosen', async () => {
		mockStore()
		const wrapper = await formWith(SECTION, 'ct-woo')

		wrapper.vm.formData.caseType = 'ct-wmo'
		await flush()
		await flush()

		expect(Object.values(wrapper.vm.sectionStarts)).toEqual(['Details of the Wmo-melding'])
		expect(wrapper.vm.resolvedFields.map((field) => field.label)).toEqual(['Case type', 'Title', 'Hulpvraag'])
	})

	it('takes the title from a chosen option object without reading the store', async () => {
		const store = mockStore()
		const wrapper = await formWith(SECTION, { id: 'ct-woo', label: 'Woo-verzoek (2026)' })

		expect(Object.values(wrapper.vm.sectionStarts)).toEqual(['Details of the Woo-verzoek (2026)'])
		expect(store.fetchObject).not.toHaveBeenCalled()
	})

	it('falls back when the record has no title to name', async () => {
		mockStore()
		const wrapper = await formWith(SECTION, 'ct-unknown')

		expect(Object.values(wrapper.vm.sectionStarts)).toEqual(['Details of the case type'])
	})

	it('adds no section without a declaration, or without a chosen record', async () => {
		mockStore()
		const plain = await formWith(undefined, 'ct-woo')
		expect(plain.vm.sectionStarts).toEqual({})
		expect(plain.find('[data-testid="cn-form-dialog-section-note"]').exists()).toBe(false)

		const none = await formWith(SECTION, '')
		expect(none.vm.sectionStarts).toEqual({})
	})
})
