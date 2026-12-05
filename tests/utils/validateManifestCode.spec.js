/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Maker code sits in typed keys: `config.code` on a custom page and a `code`
 * block on a `code` widget, with each refusal of design D1 naming the page or
 * widget.
 *
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-the-manifest-declares-code-and-expressions-in-typed-keys
 */
import { validateManifestV2 } from '../../src/utils/validateManifest.js'

const CODE = { html: '<div id="plan"></div>', css: '#plan { height: 100%; }', js: 'cn.onInputs(() => {})', inputs: ['object'] }
function manifest(pages) {
	return {
		$schema: 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json',
		version: '2.0.0',
		menu: [],
		pages,
	}
}
const codePage = (over = {}) => ({ id: 'plan', route: '/plan', type: 'custom', title: 'Floor plan', _note: 'maker code', config: { code: CODE }, ...over })
const detail = (widgets) => ({ id: 'asset', route: '/assets/:id', type: 'detail', title: 'Asset', config: { register: 'r', schema: 's' }, widgets })
const codeWidget = (over = {}) => ({ id: 'plattegrond', widgetKey: 'code-frame', slot: 'body', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 6, code: CODE, ...over })

describe('validateManifestV2: maker code', () => {
	it('accepts config.code on a custom page and a code widget', () => {
		expect(validateManifestV2(manifest([codePage()])).errors).toEqual([])
		expect(validateManifestV2(manifest([detail([codeWidget()])])).errors).toEqual([])
	})

	it('refuses config.code beside component, naming the page', () => {
		const result = validateManifestV2(manifest([codePage({ component: 'PlanView' })]))
		expect(result.valid).toBe(false)
		expect(result.errors).toEqual(expect.arrayContaining([expect.stringContaining('page "plan" declares both component and code')]))
	})

	it('refuses config.code on a page that is not custom', () => {
		const result = validateManifestV2(manifest([{ id: 'list', route: '/list', type: 'index', title: 'List', config: { register: 'r', schema: 's', code: CODE } }]))
		expect(result.errors).toEqual(expect.arrayContaining([expect.stringContaining('page "list" is type "index"')]))
	})

	it('refuses a code block on another widget key, naming the widget', () => {
		const result = validateManifestV2(manifest([detail([codeWidget({ widgetKey: 'data' })])]))
		expect(result.errors).toEqual(expect.arrayContaining([expect.stringContaining('widget "plattegrond" on page "asset" is widgetKey "data"')]))
	})

	it('refuses a code widget without an id or without its block', () => {
		const { id: _id, ...noId } = codeWidget()
		expect(validateManifestV2(manifest([detail([noId])])).errors).toEqual(expect.arrayContaining([expect.stringContaining('needs an id')]))
		const { code: _code, ...noCode } = codeWidget()
		expect(validateManifestV2(manifest([detail([noCode])])).errors).toEqual(expect.arrayContaining([expect.stringContaining('needs a code block')]))
	})

	it('refuses an unknown key or input in the block', () => {
		expect(validateManifestV2(manifest([codePage({ config: { code: { ...CODE, inputs: ['token'] } } })])).valid).toBe(false)
		expect(validateManifestV2(manifest([codePage({ config: { code: { ...CODE, src: 'https://evil.example' } } })])).valid).toBe(false)
	})
})

describe('validateManifestV2: expressions', () => {
	const form = (field) => ({ id: 'f', route: '/f', type: 'form', title: 'Form', config: { fields: [{ key: 'total', type: 'number', label: 'Total', ...field }] } })
	const index = (column) => ({ id: 'l', route: '/l', type: 'index', title: 'List', config: { register: 'r', schema: 's', columns: [{ key: 'total', label: 'Total', ...column }] } })

	it('accepts expressionDefault and visibleWhen.expression on a form field', () => {
		expect(validateManifestV2(manifest([form({ expressionDefault: 'values.amount * values.price' })])).errors).toEqual([])
		expect(validateManifestV2(manifest([form({ visibleWhen: { expression: 'values.amount > 10' } })])).errors).toEqual([])
		expect(validateManifestV2(manifest([form({ visibleWhen: { field: 'total', op: 'gt', value: 10 } })])).errors).toEqual([])
	})

	it('refuses an empty expression and an expression beside a local condition', () => {
		expect(validateManifestV2(manifest([form({ expressionDefault: '' })])).valid).toBe(false)
		expect(validateManifestV2(manifest([form({ visibleWhen: { expression: 'x', field: 'amount' } })])).valid).toBe(false)
	})

	it('refuses visibleWhen.expression outside a form field', () => {
		const widget = codeWidget({ widgetKey: 'data', code: undefined, visibleWhen: { expression: 'row.a' } })
		delete widget.code
		expect(validateManifestV2(manifest([detail([widget])])).valid).toBe(false)
	})

	it('accepts a text expression column and refuses any other value', () => {
		expect(validateManifestV2(manifest([index({ expression: 'row.amount * row.price' })])).errors).toEqual([])
		const result = validateManifestV2(manifest([index({ expression: 3 })]))
		expect(result.errors).toEqual(expect.arrayContaining([expect.stringContaining('column "total" on page "l" needs its expression as non-empty text')]))
	})
})

describe('the QR / barcode widget keeps its key', () => {
	it('accepts widgetKey "code" without a code block or id', () => {
		const qr = { widgetKey: 'code', slot: 'body', gridX: 0, gridY: 0, gridWidth: 4, gridHeight: 4, props: { format: 'qr', source: 'address' } }
		expect(validateManifestV2(manifest([detail([qr])])).errors).toEqual([])
	})
})
