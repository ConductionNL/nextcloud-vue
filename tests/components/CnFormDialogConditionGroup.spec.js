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

describe('CnFormDialog: what a segment form needs', () => {
	const segmentOverrides = {
		entityType: { readOnlyOnEdit: true, clearsOnChange: ['rules'] },
		rules: { widget: 'conditionGroup', required: true, conditionGroup: { fields: fieldsFor } },
	}
	const open = (item) => mount(CnFormDialog, { props: { schema, item, fieldOverrides: segmentOverrides }, global: { stubs } })

	it('opens a stored bare condition or list as one AND group', async () => {
		const leaf = await open({ id: 's1', entityType: 'client', rules: place })
		await flush()
		expect(leaf.vm.formData.rules).toEqual({ type: 'AND', children: [place] })
		expect(leaf.findComponent({ name: 'CnConditionGroupEditor' }).props('value')).toEqual({ type: 'AND', children: [place] })
		const list = open({ id: 's2', entityType: 'client', rules: [place] })
		await flush()
		expect(list.vm.formData.rules).toEqual({ type: 'AND', children: [place] })
		const lower = open({ id: 's3', entityType: 'client', rules: { type: 'or', children: [place] } })
		await flush()
		expect(lower.vm.formData.rules.type).toBe('OR')
	})

	it('locks a readOnlyOnEdit field on edit only', async () => {
		const edit = open({ id: 's1', entityType: 'client', rules: { type: 'AND', children: [place] } })
		await flush()
		expect(edit.vm.resolvedFields.find((f) => f.key === 'entityType').readOnly).toBe(true)
		const create = open(null)
		await flush()
		expect(create.vm.resolvedFields.find((f) => f.key === 'entityType').readOnly).toBe(false)
	})

	it('empties the rules when the audience changes, not when it is set to the same value', async () => {
		const w = open(null)
		await flush()
		w.vm.updateField('entityType', 'client')
		w.vm.updateField('rules', { type: 'AND', children: [place] })
		w.vm.updateField('entityType', 'client')
		expect(w.vm.formData.rules).toEqual({ type: 'AND', children: [place] })
		w.vm.updateField('entityType', 'contact')
		expect(w.vm.formData.rules).toEqual({ type: 'AND', children: [] })
	})

	it('keeps Save disabled while the rules are empty or unfinished, and says why', async () => {
		const w = open(null)
		await flush()
		expect(w.vm.missingRequiredFields.map((f) => f.key)).toContain('rules')
		w.vm.updateField('rules', { type: 'AND', children: [place, { type: 'OR', children: [] }] })
		await flush()
		expect(w.vm.missingRequiredFields.map((f) => f.key)).not.toContain('rules')
		expect(w.vm.unfinishedConditionGroups.map((f) => f.key)).toEqual(['rules'])
		expect(w.find('[data-testid="cn-form-dialog-unfinished-conditions"]').exists()).toBe(true)
		w.vm.updateField('rules', { type: 'AND', children: [place] })
		await flush()
		expect(w.vm.unfinishedConditionGroups).toEqual([])
		expect(w.find('[data-testid="cn-form-dialog-unfinished-conditions"]').exists()).toBe(false)
	})
})

describe('asConditionGroup', () => {
	const { asConditionGroup } = require('../../src/components/CnConditionGroupEditor/conditionTree.js')
	it('keeps a proper group as the same object', () => {
		const g = { type: 'AND', children: [] }
		expect(asConditionGroup(g)).toBe(g)
		expect(asConditionGroup(null)).toEqual({ type: 'AND', children: [] })
		expect(asConditionGroup({ children: [place] })).toEqual({ type: 'AND', children: [place] })
	})
})

describe('CnFormDialog: a hint widget reports on the value', () => {
	const Hint = { name: 'RulesHint', props: ['field', 'value', 'formData'], emits: ['invalid', 'node-errors'], template: '<div class="rules-hint" />' }
	const open = () => mount(CnFormDialog, {
		props: { schema, item: { id: 's1', entityType: 'client', rules: { type: 'AND', children: [place] } }, fieldOverrides: { rules: { widget: 'conditionGroup', hintWidget: 'RulesHint', conditionGroup: { fields: fieldsFor, errors: { '$.children[9]': 'config' } } } } },
		global: { stubs, provide: { cnCustomComponents: { RulesHint: Hint } } },
	})

	it('holds Save with the widget\'s message until it reports null', async () => {
		const w = open()
		await flush()
		const hint = w.findComponent({ name: 'RulesHint' })
		expect(hint.exists()).toBe(true)
		hint.vm.$emit('invalid', 'field "x" is not declared.')
		await flush()
		expect(w.vm.hintInvalidMessage).toBe('field "x" is not declared.')
		expect(w.find('[data-testid="cn-form-dialog-hint-invalid"]').text()).toBe('field "x" is not declared.')
		hint.vm.$emit('invalid', null)
		await flush()
		expect(w.vm.hintInvalidMessage).toBe('')
		expect(w.find('[data-testid="cn-form-dialog-hint-invalid"]').exists()).toBe(false)
	})

	it('shows node errors the widget reports on the condition group, beside the config\'s', async () => {
		const w = open()
		await flush()
		w.findComponent({ name: 'RulesHint' }).vm.$emit('node-errors', { '$.children[0]': 'not declared' })
		await flush()
		expect(w.findComponent({ name: 'CnConditionGroupEditor' }).props('errors')).toEqual({ '$.children[9]': 'config', '$.children[0]': 'not declared' })
	})
})

describe('CnFormDialog: a condition group in a two-column form', () => {
	it('spans both columns', async () => {
		const w = mount(CnFormDialog, { props: { schema, item: null, columns: 2, fieldOverrides: { rules: { widget: 'conditionGroup', conditionGroup: { fields: fieldsFor } } } }, global: { stubs } })
		await flush()
		const rules = w.vm.resolvedFields.find((f) => f.key === 'rules')
		const audience = w.vm.resolvedFields.find((f) => f.key === 'entityType')
		expect(w.vm.fieldSpansBothColumns(rules)).toBe(true)
		expect(w.vm.fieldSpansBothColumns(audience)).toBe(false)
	})
})

describe('CnFormDialog: a field locked by readOnlyWhen', () => {
	const lockSchema = {
		title: 'Case',
		properties: {
			originSystem: { type: 'string', title: 'Origin' },
			publishTarget: {
				type: 'string',
				title: 'Publish target',
				readOnlyWhen: { field: 'originSystem', op: 'notEmpty' },
				readOnlyHint: 'Synced from another tracker.',
			},
		},
	}
	const field = (w) => w.vm.resolvedFields.find((f) => f.key === 'publishTarget')
	const open = (item) => mount(CnFormDialog, { props: { schema: lockSchema, item }, global: { stubs } })

	it('is read-only with its hint while the condition holds', async () => {
		const w = open({ id: 'c1', originSystem: 'jira' })
		await flush()
		expect(field(w).readOnly).toBe(true)
		expect(field(w).readOnlyReason).toBe('Synced from another tracker.')
	})

	it('stays editable without the condition', async () => {
		const w = open({ id: 'c2' })
		await flush()
		expect(field(w).readOnly).toBeFalsy()
		expect(field(w).readOnlyReason).toBeUndefined()
	})
})
