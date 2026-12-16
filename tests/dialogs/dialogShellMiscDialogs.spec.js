/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * dialog-shell 2.5: the journey, metadata, task, AI history, relation link,
 * replace values and smart paste dialogs render on the shell (CnDialog,
 * REQ-DG-027). Cancel carries the danger focus marker and every loading icon
 * has an accessible name (REQ-DG-025). Read from the component source.
 *
 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-027-every-library-dialog-adopts-the-shell
 */
const fs = require('fs')
const path = require('path')

const src = path.join(__dirname, '../../src')
const files = [
	'components/CnJourneyDialog/CnJourneyDialog.vue',
	'components/CnObjectMetadataModal/CnObjectMetadataModal.vue',
	'components/CnTaskFormDialog/CnTaskFormDialog.vue',
	'components/CnTasksWidget/CnTaskDelegateDialog.vue',
	'dialogs/CnAiHistoryDialog.vue',
	'dialogs/CnRelationLinkModal.vue',
	'dialogs/CnReplaceValuesDialog.vue',
	'dialogs/CnSmartPasteDialog.vue',
]

function template(file) {
	const text = fs.readFileSync(path.join(src, file), 'utf8')
	return text.slice(0, text.indexOf('<script')).replace(/<!--[\s\S]*?-->/g, '')
}

describe('dialog-shell 2.5: the other library dialogs on the shell', () => {
	it.each(files)('%s renders through CnDialog', (file) => {
		const tpl = template(file)
		expect(tpl).toContain('<CnDialog')
		expect(tpl).not.toMatch(/<Nc(Dialog|Modal)\b/)
	})

	it.each(files)('%s: every loading icon has an accessible name', (file) => {
		for (const tag of template(file).match(/<NcLoadingIcon[^>]*>/g) || []) {
			expect(tag).toContain(':name=')
		}
	})

	it.each([
		'components/CnTasksWidget/CnTaskDelegateDialog.vue',
		'dialogs/CnRelationLinkModal.vue',
		'dialogs/CnReplaceValuesDialog.vue',
		'dialogs/CnSmartPasteDialog.vue',
	])('%s: the first footer button is Cancel, marked for the first focus, before the primary', (file) => {
		const tpl = template(file)
		const f = tpl.slice(tpl.indexOf('<template #actions>'))
		const first = f.slice(f.indexOf('<NcButton'), f.indexOf('>', f.indexOf('<NcButton')))
		expect(first).toContain('data-cn-dialog-cancel')
		expect(f.indexOf('data-cn-dialog-cancel')).toBeLessThan(f.indexOf('variant="primary"'))
	})

	it('small dialogs take the confirm width, large ones the browse width', () => {
		expect(template('dialogs/CnRelationLinkModal.vue')).toContain('defaultWidth="confirm"')
		expect(template('dialogs/CnReplaceValuesDialog.vue')).toContain('defaultWidth="confirm"')
		expect(template('components/CnJourneyDialog/CnJourneyDialog.vue')).toContain('defaultWidth="browse"')
		expect(template('components/CnObjectMetadataModal/CnObjectMetadataModal.vue')).toContain('defaultWidth="browse"')
	})
})
