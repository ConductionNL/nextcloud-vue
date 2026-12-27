// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/*
 * CnObjectDataWidget: `showExtendsFormFields` adds the fields an
 * `x-openregister-extends-form` declaration defines for the object, as
 * read-only rows after the schema's own, with the answers the object stores.
 *
 * @spec openspec/changes/case-page-type-fields/specs/case-type-packages/spec.md
 */

import { shallowMount } from '@vue/test-utils'
import CnObjectDataWidget from '../../src/components/CnObjectDataWidget/CnObjectDataWidget.vue'

const schema = {
	properties: {
		title: { type: 'string', title: 'Title', order: 1 },
		caseType: {
			type: 'string',
			order: 2,
			'x-openregister-extends-form': {
				definitions: { schema: 'propertyDefinition', filter: { caseType: '$value' } },
				map: { title: 'name', type: 'type', label: 'label' },
				values: { mode: 'array', arrayKey: 'properties', definitionRef: 'propertyDefinition', nameKey: 'name', valueKey: 'value' },
			},
		},
	},
}

const definitions = [
	{ id: 'd1', name: 'repository', label: 'Repository', type: 'string' },
	{ id: 'd2', name: 'issueNummer', label: 'Issue number', type: 'integer' },
	{ id: 'd3', name: 'unanswered', label: 'Unanswered', type: 'string' },
]

function makeStore(records) {
	return {
		objectTypeRegistry: {},
		createObjectTypeSlug: (register, schemaSlug) => `${register}-${schemaSlug}`,
		registerObjectType() {},
		fetchCollectionForOptions: jest.fn(async () => records),
	}
}

async function mountWith(objectData, store, props = {}) {
	const w = shallowMount(CnObjectDataWidget, {
		propsData: { schema, objectData, store, showExtendsFormFields: true, ...props },
		mocks: { t: (app, s) => s },
		provide: { cnObjectContext: { register: 'dossiq', schema: 'case', objectId: 'c1' } },
	})
	await new Promise((resolve) => setTimeout(resolve, 0))
	await w.vm.$nextTick()
	return w
}

describe('CnObjectDataWidget showExtendsFormFields', () => {
	const objectData = {
		id: 'c1',
		title: 'Fix login',
		caseType: 'ct1',
		properties: [
			{ propertyDefinition: 'd1', value: 'example-org/example-repo' },
			{ propertyDefinition: 'd2', value: '42' },
		],
	}

	it('shows each answered definition as a row after the standard rows, labelled by its definition', async () => {
		const store = makeStore(definitions)
		const w = await mountWith(objectData, store)
		const keys = w.vm.resolvedFields.map((f) => f.key)
		expect(keys.slice(-2)).toEqual(['x-prop:d1', 'x-prop:d2'])
		expect(keys.slice(0, 2)).toEqual(['title', 'caseType'])
		expect(w.vm.resolvedFields[2].label).toBe('Repository')
		expect(w.vm.fieldValues['x-prop:d2']).toBe(42)
		expect(store.fetchCollectionForOptions.mock.calls[0][1].caseType).toBe('ct1')
	})

	it('shows nothing extra when the case type defines no fields', async () => {
		const w = await mountWith(objectData, makeStore([]))
		expect(w.vm.resolvedFields.map((f) => f.key).sort()).toEqual(['caseType', 'title'])
	})

	it('keeps the added rows when an include list names the standard ones', async () => {
		const w = await mountWith(objectData, makeStore(definitions), { include: ['title'] })
		expect(w.vm.resolvedFields.map((f) => f.key)).toEqual(['title', 'x-prop:d1', 'x-prop:d2'])
	})

	it('does not load anything without the prop', async () => {
		const store = makeStore(definitions)
		const w = await mountWith(objectData, store, { showExtendsFormFields: false })
		expect(store.fetchCollectionForOptions).not.toHaveBeenCalled()
		expect(w.vm.resolvedFields.map((f) => f.key).sort()).toEqual(['caseType', 'title'])
	})
})
