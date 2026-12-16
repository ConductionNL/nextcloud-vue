/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/archive/2026-12-05-reference-specs-read-named-fields/tasks.md#task-1
 */
import { flushPromises, mount } from '@vue/test-utils'

const mockStore = {
	objects: {},
	objectTypeRegistry: {},
	registerObjectType: jest.fn(function(slug, schema, register) { this.objectTypeRegistry[slug] = { schema, register } }),
	fetchCollectionForOptions: jest.fn(async () => []),
}
jest.mock('../../src/store/useObjectStore.js', () => ({ __esModule: true, useObjectStore: () => mockStore }))

const builds = []
jest.mock('../../src/utils/schema.js', () => {
	const actual = jest.requireActual('../../src/utils/schema.js')
	return {
		__esModule: true,
		...actual,
		fieldsFromSchema: (schema, options) => {
			const fields = actual.fieldsFromSchema(schema, options)
			builds.push(fields.map((field) => field.key))
			return fields
		},
	}
})

import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

const { fieldsFromSchema } = jest.requireActual('../../src/utils/schema.js')

const properties = { title: { type: 'string' } }
for (let i = 0; i < 60; i++) {
	properties[`note${i}`] = { type: 'string', description: `Note ${i}` }
}
properties.case = { type: 'string', $ref: 'case', 'x-external-register': 'dossiq', readOnly: true }
properties.status = { type: 'string', $ref: 'statusType', 'x-external-register': 'dossiq' }
const schema = { title: 'Task', properties }
const rows = [{ id: 't1', title: 'One', case: 'c1', status: 's1' }]
const stubs = { CnDataTable: true, CnCardGrid: true, CnPagination: true, CnActionsBar: true, CnContextMenu: true, CnRowActions: true, CnIndexSidebar: true }

function mountPage(columns) {
	return mount(CnIndexPage, {
		props: { title: 'Tasks', schema, objects: rows, columns },
		global: { stubs, mocks: { $router: { push: jest.fn() } }, provide: { cnManifest: null } },
	})
}

beforeEach(() => {
	builds.length = 0
	mockStore.objectTypeRegistry = {}
})

describe('CnIndexPage reference look-ups build only the fields they read', () => {
	it('builds the referenced keys only, read-only ones included', async () => {
		const w = mountPage([{ key: 'title' }, { key: 'case', labelField: 'title' }, { key: 'status', labelField: 'name' }])
		await flushPromises()
		const specs = w.vm.refLabelSpecs
		expect(specs.map((spec) => [spec.key, spec.schema, spec.register])).toEqual([
			['case', 'case', 'dossiq'],
			['status', 'statusType', 'dossiq'],
		])
		expect(builds.length).toBeGreaterThan(0)
		for (const keys of builds) {
			expect(keys.every((key) => key === 'case' || key === 'status')).toBe(true)
		}
	})

	it('derives the same references as the full field list', async () => {
		const w = mountPage([{ key: 'case', labelField: 'title' }, { key: 'status', labelField: 'name' }, { key: 'nested.case', labelField: 'title' }])
		await flushPromises()
		const full = fieldsFromSchema(schema, { includeReadOnly: true })
		const expected = ['case', 'status', 'nested.case']
			.map((key) => full.find((field) => field.key === key))
			.filter((field) => field && field.reference)
			.map((field) => [field.key, String(field.reference.schema)])
		expect(w.vm.refLabelSpecs.map((spec) => [spec.key, spec.schema])).toEqual(expected)
	})

	it('builds no field when no column asks for a label', async () => {
		const w = mountPage([{ key: 'title' }, { key: 'case' }])
		await flushPromises()
		expect(w.vm.refLabelSpecs).toEqual([])
		expect(builds).toEqual([])
	})
})
