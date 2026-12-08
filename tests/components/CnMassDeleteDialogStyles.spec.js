/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * "Delete items" keeps the row layout of its base dialog (dossiq#5824): the
 * preset `extends` CnMassActionDialog, and an extending component renders
 * without the base file's scope id, so the base's styles must not be scoped.
 *
 * @spec openspec/specs/dialog-item-names/spec.md#requirement-the-bulk-delete-dialog-lays-out-its-rows-as-the-copy-dialog
 */

import fs from 'fs'
import path from 'path'

const source = fs.readFileSync(path.resolve(__dirname, '../../src/components/CnMassActionDialog/CnMassActionDialog.vue'), 'utf8')

describe('CnMassActionDialog styles', () => {
	it('are not scoped, so an extending preset gets them', () => {
		expect(source).toMatch(/<style>\s/)
		expect(source).not.toMatch(/<style[^>]*\bscoped\b/)
	})

	it('lay out the list and its rows: 12px under the note, 300px scroll, rows 8px 12px with a divider, name and button on one line', () => {
		const style = source.slice(source.indexOf('<style>'))
		const rule = (selector) => style.slice(style.indexOf(`${selector} {`), style.indexOf('}', style.indexOf(`${selector} {`)))
		expect(rule('.cn-mass-delete__list')).toMatch(/max-height: 300px;[\s\S]*overflow-y: auto;[\s\S]*margin-top: 12px;/)
		expect(rule('.cn-mass-delete__item')).toMatch(/display: flex;[\s\S]*justify-content: space-between;[\s\S]*padding: 8px 12px;[\s\S]*border-bottom: 1px solid var\(--color-border\);/)
	})
})
