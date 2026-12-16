/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * dialog-shell 2.4: the flow dialogs and CnRunNodeDialog render on the shell
 * (CnDialog, REQ-DG-027). A remove action is tertiary, at the start of the
 * footer; Cancel carries the danger focus marker; loading icons are named.
 * CnFlowEditModal is a full-screen editor and is excluded; its discard confirm
 * is a danger dialog on the shell. Read from the component source.
 *
 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-027-every-library-dialog-adopts-the-shell
 */
const fs = require('fs')
const path = require('path')

const dir = path.join(__dirname, '../../src/dialogs')

function source(file) {
	return fs.readFileSync(path.join(dir, file), 'utf8')
}

function template(file) {
	const text = source(file)
	return text.slice(0, text.indexOf('<script')).replace(/<!--[\s\S]*?-->/g, '')
}

const onShell = [
	'CnFlowEdgeEditModal.vue',
	'CnFlowNodeEditModal.vue',
	'CnFlowPublishDialog.vue',
	'CnFlowSettingsModal.vue',
	'CnFlowStepPickerModal.vue',
	'CnRunNodeDialog.vue',
]

describe('dialog-shell 2.4: flow dialogs on the shell', () => {
	it.each(onShell)('%s renders through CnDialog', (file) => {
		const tpl = template(file)
		expect(tpl).toContain('<CnDialog')
		expect(tpl).not.toMatch(/<Nc(Dialog|Modal)\b/)
	})

	it.each([
		['CnFlowEdgeEditModal.vue', 'removeConnection'],
		['CnFlowNodeEditModal.vue', 'removeStep'],
	])('%s: the remove action is tertiary and Cancel is marked', (file, handler) => {
		const tpl = template(file)
		const f = tpl.slice(tpl.lastIndexOf('<template #actions>'))
		expect(f.indexOf('cn-dialog__tertiary')).toBeLessThan(f.indexOf(handler))
		expect(f.indexOf('</div>')).toBeLessThan(f.indexOf('data-cn-dialog-cancel'))
		expect(f.indexOf('data-cn-dialog-cancel')).toBeLessThan(f.indexOf('variant="primary"'))
	})

	it.each(onShell)('%s: every loading icon has an accessible name', (file) => {
		for (const tag of template(file).match(/<NcLoadingIcon[^>]*>/g) || []) {
			expect(tag).toContain(':name=')
		}
	})

	it('the step picker takes the browse width, the edge editor the confirm width', () => {
		expect(template('CnFlowStepPickerModal.vue')).toContain('defaultWidth="browse"')
		expect(template('CnFlowEdgeEditModal.vue')).toContain('defaultWidth="confirm"')
	})

	it('CnFlowEditModal is excluded, and its discard confirm is a danger dialog on the shell', () => {
		expect(source('CnFlowEditModal.vue')).toContain('@dialog-shell exclude')
		const tpl = template('CnFlowEditModal.vue')
		const confirm = tpl.slice(tpl.indexOf('<CnDialog'), tpl.indexOf('</CnDialog>'))
		expect(confirm).toContain('variant="danger"')
		expect(confirm).toContain('data-cn-dialog-cancel')
	})
})
