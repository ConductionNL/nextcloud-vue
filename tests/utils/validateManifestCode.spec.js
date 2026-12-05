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
const codeWidget = (over = {}) => ({ id: 'plattegrond', widgetKey: 'code', slot: 'body', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 6, code: CODE, ...over })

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
