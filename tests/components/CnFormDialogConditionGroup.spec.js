/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A condition-group field (widget 'conditionGroup') in CnFormDialog: tree in,
 * tree out, the field list following another field, an unfinished tree blocking
 * the submit. pipelinq change segment-form-dialog-as-manifest-config, task 1.1.
 */
import { mount } from '@vue/test-utils'

jest.mock('../../src/store/useObjectStore.js', () => ({
	__esModule: true,
	useObjectStore: () => ({ objectTypeRegistry: {}, errors: {}, createObjectTypeSlug: (a, b) => `${a}-${b}`, registerObjectType: jest.fn(), fetchCollectionForOptions: jest.fn().mockResolvedValue([]), collections: {} }),
}))

import CnFormDialog from '../../src/components/CnFormDialog/CnFormDialog.vue'
import { conditionTreeTally } from '../../src/components/CnConditionGroupEditor/conditionTree.js'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const stubs = {
	NcDialog: { template: '<div><slot /><slot name="actions" /></div>' },
	NcButton: true,
	NcNoteCard: true,
	NcLoadingIcon: true,
	NcTextField: true,
	NcSelect: true,
	CnConditionGroupEditor: { name: 'CnConditionGroupEditor', props: ['value', 'fields', 'operators', 'maxDepth', 'errors', 'emptyText'], template: '<div class="stub-cge" />' },
}
const schema = {
	title: 'Segment',
	properties: {
		entityType: { type: 'string', title: 'Audience', enum: ['client', 'contact'] },
		rules: { type: 'object', title: 'Rules' },
	},
}
const place = { field: 'place', operator: 'equals', value: 'Zuiddrecht' }
const fieldsFor = (values) => (values.entityType === 'contact' ? [{ id: 'email', label: 'Email' }] : [{ id: 'place', label: 'Place' }])
const overrides = (extra = {}) => ({ rules: { widget: 'conditionGroup', required: true, conditionGroup: { fields: fieldsFor, maxDepth: 1, ...extra } } })

const mountIt = (item, extra) => mount(CnFormDialog, { props: { schema, item, fieldOverrides: overrides(extra) }, global: { stubs } })

describe('conditionTreeTally', () => {
	it('counts conditions and unfinished nodes', () => {
		expect(conditionTreeTally({ type: 'AND', children: [] })).toEqual({ conditions: 0, unfinished: 0 })
		expect(conditionTreeTally({ type: 'AND', children: [place, { type: 'OR', children: [] }] })).toEqual({ conditions: 1, unfinished: 1 })
		expect(conditionTreeTally({ type: 'AND', children: [{ field: 'place', operator: 'equals', value: '' }] }).unfinished).toBe(1)
		expect(conditionTreeTally([place, place])).toEqual({ conditions: 2, unfinished: 0 })
		expect(conditionTreeTally(place)).toEqual({ conditions: 1, unfinished: 0 })
		expect(conditionTreeTally(null)).toEqual({ conditions: 0, unfinished: 0 })
	})
	it('lets a valueless operator go without a value', () => {
		const tree = { type: 'AND', children: [{ field: 'place', operator: 'isEmpty' }] }
		expect(conditionTreeTally(tree).unfinished).toBe(1)
		expect(conditionTreeTally(tree, ['isEmpty']).unfinished).toBe(0)
	})
})

describe('CnFormDialog conditionGroup field', () => {
	it('mounts the group editor with the stored tree and the config', async () => {
		const tree = { type: 'AND', children: [place, { type: 'OR', children: [place] }] }
		const w = mountIt({ entityType: 'client', rules: tree })
		await flush()
		const editor = w.findComponent({ name: 'CnConditionGroupEditor' })
		expect(editor.exists()).toBe(true)
		expect(editor.props('value')).toEqual(tree)
		expect(editor.props('maxDepth')).toBe(1)
		expect(editor.props('fields')).toEqual([{ id: 'place', label: 'Place' }])
	})

	it('gives an empty AND group when nothing is stored, and the editor output becomes the value', async () => {
		const w = mountIt(null)
		await flush()
		const editor = w.findComponent({ name: 'CnConditionGroupEditor' })
		expect(editor.props('value')).toEqual({ type: 'AND', children: [] })
		const tree = { type: 'OR', children: [place] }
		editor.vm.$emit('input', tree)
		await flush()
		expect(w.vm.formData.rules).toEqual(tree)
	})

	it('follows another field when fields is a function of the form values', async () => {
		const w = mountIt({ entityType: 'contact', rules: { type: 'AND', children: [] } })
		await flush()
		expect(w.findComponent({ name: 'CnConditionGroupEditor' }).props('fields')).toEqual([{ id: 'email', label: 'Email' }])
	})

	it('blocks the submit on an unfinished condition or an empty group', async () => {
		const w = mountIt({ entityType: 'client', rules: { type: 'AND', children: [place, { type: 'OR', children: [] }] } })
		await flush()
		expect(w.vm.validate()).toBe(false)
		expect(w.vm.errors.rules).toBe('Complete every condition, or remove it.')
		w.vm.updateField('rules', { type: 'AND', children: [place] })
		await flush()
		expect(w.vm.validate()).toBe(true)
	})

	it('treats an empty root as no value for a required field', async () => {
		const w = mountIt({ entityType: 'client', rules: { type: 'AND', children: [] } })
		await flush()
		expect(w.vm.validate()).toBe(false)
		expect(w.vm.errors.rules).toBe('Rules is required.')
	})
})

describe('CnFormDialog conditionGroup by registered name', () => {
	it('resolves fields and operators named in a manifest against the registry', async () => {
		const ops = () => [{ value: 'equals', label: 'equals' }]
		const w = mount(CnFormDialog, {
			props: { schema, item: { entityType: 'contact', rules: { type: 'AND', children: [] } }, fieldOverrides: { rules: { widget: 'conditionGroup', conditionGroup: { fields: 'segmentFields', operators: 'segmentOperators' } } } },
			global: { stubs, provide: { cnRegistry: { segmentFields: { handler: fieldsFor } }, cnCustomComponents: { segmentOperators: ops } } },
		})
		await flush()
		const editor = w.findComponent({ name: 'CnConditionGroupEditor' })
		expect(editor.props('fields')).toEqual([{ id: 'email', label: 'Email' }])
		expect(editor.props('operators')).toBe(ops)
	})

	it('offers no fields for a name nothing answers to', async () => {
		const w = mount(CnFormDialog, {
			props: { schema, item: null, fieldOverrides: { rules: { widget: 'conditionGroup', conditionGroup: { fields: 'missing', operators: 'missing' } } } },
			global: { stubs },
		})
		await flush()
		const editor = w.findComponent({ name: 'CnConditionGroupEditor' })
		expect(editor.props('fields')).toEqual([])
		expect(editor.props('operators')).toBeNull()
	})
})
