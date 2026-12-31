/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * A reference picker lists objects whose schema has no `id` property of its
 * own (a GEMMA element carries its id only in `@self`), so the options are
 * not filtered away and the picker does not read "No results".
 *
 * @spec openspec/changes/reference-options-without-a-top-level-id/specs/form-dialog-references/spec.md
 */

import { mount } from '@vue/test-utils'

const mockStore = {
	objectTypeRegistry: {},
	createObjectTypeSlug: (register, schema) => `${register}/${schema}`,
	registerObjectType: jest.fn((slug) => {
		mockStore.objectTypeRegistry[slug] = {}
	}),
	fetchCollectionForOptions: jest.fn(),
	fetchObject: jest.fn().mockResolvedValue(null),
	getCachedObject: () => null,
}

jest.mock('../../src/store/useObjectStore.js', () => ({
	__esModule: true,
	useObjectStore: () => mockStore,
}))

// Import AFTER the mock is registered.
import CnFormDialog from '../../src/components/CnFormDialog/CnFormDialog.vue'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const stubs = {
	NcDialog: { template: '<div><slot /><slot name="actions" /></div>' },
	NcButton: { template: '<button><slot /></button>' },
	NcNoteCard: true,
	NcLoadingIcon: true,
	NcTextField: true,
	NcSelect: true,
	NcCheckboxRadioSwitch: true,
	NcDateTimePickerNative: true,
	CnResourceSelect: true,
	CnFieldHelper: true,
	CnJsonViewer: true,
}

const schema = {
	title: 'Connection',
	properties: {
		title: { type: 'string', title: 'Title', order: 1 },
		provision: { type: 'string', format: 'uuid', $ref: 'element', title: 'Facility', order: 2 },
	},
}

function mountForm() {
	return mount(CnFormDialog, {
		propsData: { schema, item: null, register: 'stackiq' },
		stubs,
	})
}

beforeEach(() => {
	mockStore.objectTypeRegistry = {}
	mockStore.fetchCollectionForOptions.mockReset()
})

describe('CnFormDialog reference options for objects without a top-level id', () => {
	it('lists an object that only carries its id in @self', async () => {
		mockStore.fetchCollectionForOptions.mockResolvedValue([
			{ name: 'Basisregistratie Personen', '@self': { id: 'el-1' } },
			{ id: 'el-2', name: 'Own id' },
			{ name: 'No id at all' },
		])
		const wrapper = mountForm()
		await flush()

		const field = wrapper.vm.resolvedFields.find((f) => f.key === 'provision')
		const options = await wrapper.vm.fetchReferenceOptions(field, 'basis')

		expect(options).toEqual([
			{ id: 'el-1', label: 'Basisregistratie Personen' },
			{ id: 'el-2', label: 'Own id' },
		])
		expect(wrapper.vm.referenceLabels['el-1']).toBe('Basisregistratie Personen')
	})

	it('resolves the label of a stored reference whose object has the id in @self', async () => {
		mockStore.fetchObject.mockResolvedValue({ name: 'Basisregistratie Personen', '@self': { id: 'el-1' } })
		const wrapper = mountForm()
		await flush()

		const field = wrapper.vm.resolvedFields.find((f) => f.key === 'provision')
		await wrapper.vm.resolveReferenceLabel(field, 'el-1')

		expect(wrapper.vm.referenceLabels['el-1']).toBe('Basisregistratie Personen')
	})
})
