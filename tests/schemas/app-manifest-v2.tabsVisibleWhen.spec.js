/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/specs/tabs-widget/spec.md#requirement-a-tab-may-declare-a-visibility-condition
 */
const { validateManifestV2 } = require('../../src/utils/validateManifest.js')

function manifest(tabs) {
	return {
		$schema: 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json',
		version: '1.0.0',
		menu: [],
		pages: [{
			id: 'case',
			route: '/cases/:id',
			type: 'detail',
			title: 'Case',
			config: { register: 'r', schema: 'case' },
			widgets: [{ widgetKey: 'tabs', slot: 'body', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 4, id: 'panels', props: { content: { tabs } } }],
		}],
	}
}

describe('tabs widget: visibleWhen on a tab entry', () => {
	it('accepts a source-mode condition', () => {
		const result = validateManifestV2(manifest([{ id: 'participants', widgetId: 'w', visibleWhen: { source: { register: 'r', schema: 'role', filter: { case: '@objectId' } }, field: '@total', op: 'gt', value: 0 } }]))
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('accepts a local condition and a tab without the key', () => {
		expect(validateManifestV2(manifest([{ widgetId: 'a', visibleWhen: { field: 'decision', op: 'neq', value: null } }, { widgetId: 'b' }, 'c'])).valid).toBe(true)
	})

	it('refuses a condition that is not a visibleWhen predicate', () => {
		const result = validateManifestV2(manifest([{ id: 'participants', widgetId: 'w', visibleWhen: 'when-there-are-roles' }]))
		expect(result.valid).toBe(false)
		expect(JSON.stringify(result.errors)).toContain('visibleWhen')
	})

	describe('with the page schema supplied', () => {
		const schemas = { case: { type: 'object', properties: { decision: { type: 'string' }, status: { type: 'string' } } } }

		it('refuses a local condition naming a field the schema lacks, naming the tab and the field', () => {
			const result = validateManifestV2(manifest([{ id: 'decision', widgetId: 'w', visibleWhen: { field: 'nope', op: 'eq', value: 1 } }]), { schemas })
			expect(result.valid).toBe(false)
			expect(result.errors).toHaveLength(1)
			expect(result.errors[0]).toContain('tab "decision"')
			expect(result.errors[0]).toContain('"nope"')
			expect(result.errors[0]).toContain('/pages/0/widgets/0/props/content/tabs/0/visibleWhen/field')
		})

		it('accepts a field the schema has, a dotted path on it and an all/any of them', () => {
			const tabs = [
				{ id: 'a', widgetId: 'a', visibleWhen: { field: 'decision', op: 'neq', value: null } },
				{ id: 'b', widgetId: 'b', visibleWhen: { field: 'status.code', op: 'eq', value: 'open' } },
				{ id: 'c', widgetId: 'c', visibleWhen: { all: [{ field: 'decision', op: 'neq', value: null }, { any: [{ field: 'status', op: 'eq', value: 'x' }] }] } },
			]
			expect(validateManifestV2(manifest(tabs), { schemas }).errors).toEqual([])
		})

		it('checks the parts of an all/any and names the tab by widgetId when it has no id', () => {
			const result = validateManifestV2(manifest([{ widgetId: 'w', visibleWhen: { any: [{ field: 'decision', op: 'neq', value: null }, { field: 'missing', op: 'eq', value: 1 }] } }]), { schemas })
			expect(result.valid).toBe(false)
			expect(result.errors[0]).toContain('tab "w" reads "missing"')
		})

		it('leaves source conditions and @-fields alone', () => {
			const tabs = [
				{ id: 'p', widgetId: 'p', visibleWhen: { source: { register: 'r', schema: 'role', filter: { case: '@objectId' } }, field: '@total', op: 'gt', value: 0 } },
				{ id: 'q', widgetId: 'q', visibleWhen: { field: '@context.parent', op: 'neq', value: null } },
			]
			expect(validateManifestV2(manifest(tabs), { schemas }).valid).toBe(true)
		})

		it('prefers a register/schema key and skips a page whose schema was not supplied', () => {
			const tab = [{ id: 'd', widgetId: 'w', visibleWhen: { field: 'onlyInR', op: 'eq', value: 1 } }]
			expect(validateManifestV2(manifest(tab), { schemas: { 'r/case': { properties: { onlyInR: {} } }, case: { properties: {} } } }).valid).toBe(true)
			expect(validateManifestV2(manifest(tab), { schemas: { other: { properties: {} } } }).valid).toBe(true)
			expect(validateManifestV2(manifest(tab)).valid).toBe(true)
		})

		it('passes the option through validateManifest', () => {
			const { validateManifest } = require('../../src/utils/validateManifest.js')
			expect(validateManifest(manifest([{ id: 'd', widgetId: 'w', visibleWhen: { field: 'nope', op: 'eq', value: 1 } }]), { schemas }).valid).toBe(false)
		})
	})
})
