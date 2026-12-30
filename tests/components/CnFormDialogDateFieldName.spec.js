/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A date field draws its own hidden label as its aria-label, which a screen
 * reader reads instead of the board label above it: the announced name must
 * say "(optional)" where the board label does (WCAG 3.3.2, 2.5.3; found by
 * learniq's WCAG forms pass, 153 date fields on 64 pages).
 *
 * @spec openspec/specs/dialog-system/spec.md
 */
import CnFormDialog from '../../src/components/CnFormDialog/CnFormDialog.vue'

const { announcedLabel, fieldLabelText } = CnFormDialog.methods
function context({ board, outer = board }) {
	return {
		isBoardLook: board,
		optionalLabel: 'optional',
		showsOuterLabel: () => outer,
		requiredSuffix(field) {
			return !board && field.required ? ' *' : ''
		},
		fieldLabelText(field) {
			return fieldLabelText.call(this, field)
		},
	}
}

describe('CnFormDialog announcedLabel', () => {
	it('says "(optional)" for an optional field under a board label', () => {
		expect(announcedLabel.call(context({ board: true }), { key: 'dueAt', label: 'Due at', required: false })).toBe('Due at (optional)')
	})

	it('names a required field in the board look without a mark', () => {
		expect(announcedLabel.call(context({ board: true }), { key: 'dueAt', label: 'Due at', required: true })).toBe('Due at')
	})

	it('keeps the Nextcloud look as it was: the asterisk on a required field', () => {
		expect(announcedLabel.call(context({ board: false }), { key: 'dueAt', label: 'Due at', required: true })).toBe('Due at *')
		expect(announcedLabel.call(context({ board: false }), { key: 'dueAt', label: 'Due at', required: false })).toBe('Due at')
	})
})

describe('CnFormDialog date field', () => {
	it('passes required to the date picker, like the text fields', () => {
		const source = require('fs').readFileSync(require('path').resolve(__dirname, '../../src/components/CnFormDialog/CnFormDialog.vue'), 'utf8')
		const picker = source.slice(source.indexOf('<NcDateTimePickerNative'), source.indexOf('/>', source.indexOf('<NcDateTimePickerNative')))
		expect(picker).toContain(':label="announcedLabel(field)"')
		expect(picker).toContain(':required="!!field.required"')
	})
})
