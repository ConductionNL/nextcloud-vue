/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * dialog-shell 2.2: the dialogs launchpad opens render on the shell
 * (CnDialog, REQ-DG-027), not on NcDialog or NcModal, and their footers read
 * tertiary actions first, then Cancel (secondary, focus target of a danger
 * dialog), then the primary (REQ-DG-025). Read from the component source.
 *
 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-027-every-library-dialog-adopts-the-shell
 */
const fs = require('fs')
const path = require('path')

function template(file) {
	const text = fs.readFileSync(path.join(__dirname, '../../src/dialogs', file), 'utf8')
	return text.slice(0, text.indexOf('<script')).replace(/<!--[\s\S]*?-->/g, '')
}
function footer(file) {
	const tpl = template(file)
	return tpl.slice(tpl.indexOf('<template #actions>'))
}

describe('dialog-shell 2.2: launchpad dialogs on the shell', () => {
	it.each([
		'CnAddWidgetModal.vue',
		'CnWidgetStyleEditorModal.vue',
		'CnWidgetVisibilityRulesModal.vue',
		'CnPageConfigModal.vue',
	])('%s renders through CnDialog', (file) => {
		const tpl = template(file)
		expect(tpl).toContain('<CnDialog')
		expect(tpl).not.toMatch(/<Nc(Dialog|Modal)\b/)
	})

	it('the style editor footer: Delete and Reset at the start, then Cancel, then Save', () => {
		const f = footer('CnWidgetStyleEditorModal.vue')
		const tertiary = f.slice(f.indexOf('cn-dialog__tertiary'), f.indexOf('</div>'))
		expect(tertiary).toContain('cn-widget-style-delete')
		expect(tertiary).toContain('cn-widget-style-reset')
		const cancel = f.indexOf('data-cn-dialog-cancel')
		expect(cancel).toBeGreaterThan(f.indexOf('</div>'))
		expect(cancel).toBeLessThan(f.indexOf('cn-widget-style-save'))
	})

	it('the visibility rules footer: Cancel as a secondary button, then Save', () => {
		const f = footer('CnWidgetVisibilityRulesModal.vue')
		const cancelTag = f.slice(f.indexOf('<NcButton'), f.indexOf('>', f.indexOf('<NcButton')))
		expect(cancelTag).toContain('data-cn-dialog-cancel')
		expect(cancelTag).not.toContain('variant="tertiary"')
		expect(f.indexOf('data-cn-dialog-cancel')).toBeLessThan(f.indexOf('cn-visibility-save'))
	})
})
