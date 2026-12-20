/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * dialog-shell 2.7 (REQ-DG-027): no library dialog mounts NcDialog or NcModal
 * itself. Every `Cn*Dialog`, `Cn*Modal`, `Cn*Picker` and `Cn*Create`
 * component renders through CnDialog, except CnDialog itself, the three
 * named exemptions and a file whose docblock carries a reason-bearing
 * `@dialog-shell exclude {reason}`. None hides NcDialog's or NcModal's name
 * with its own CSS. Read from the component source.
 *
 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-027-every-library-dialog-adopts-the-shell
 */
const fs = require('fs')
const path = require('path')

const src = path.join(__dirname, '../../src')
const EXEMPT = new Set(['CnDialog.vue', 'CnCommandPalette.vue', 'CnFilePreview.vue', 'CnWalkthrough.vue'])

function walk(dir) {
	return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const full = path.join(dir, entry.name)
		return entry.isDirectory() ? walk(full) : [full]
	})
}

const dialogs = walk(src).filter((file) => /^Cn\w*(Dialog|Modal|Picker|Create)\.vue$/.test(path.basename(file)))

function parts(file) {
	const text = fs.readFileSync(file, 'utf8')
	const scriptAt = text.indexOf('<script')
	return {
		text,
		template: text.slice(0, scriptAt < 0 ? text.length : scriptAt).replace(/<!--[\s\S]*?-->/g, ''),
		style: text.includes('<style') ? text.slice(text.indexOf('<style')).replace(/\/\*[\s\S]*?\*\//g, '') : '',
	}
}

describe('dialog-shell: every library dialog adopts the shell', () => {
	it('finds the library dialogs', () => {
		expect(dialogs.length).toBeGreaterThan(60)
	})

	it('no dialog, picker or create component mounts NcDialog or NcModal itself', () => {
		const offenders = dialogs.filter((file) => {
			if (EXEMPT.has(path.basename(file))) {
				return false
			}
			const { text, template } = parts(file)
			if (/@dialog-shell exclude \S+/.test(text)) {
				return false
			}
			return /<Nc(Dialog|Modal)\b/.test(template)
		}).map((file) => path.relative(src, file))
		expect(offenders).toEqual([])
	})

	it('an exclusion names its reason', () => {
		for (const file of dialogs) {
			const { text } = parts(file)
			for (const match of text.match(/@dialog-shell exclude.*/g) || []) {
				expect(match.replace('@dialog-shell exclude', '').trim().length).toBeGreaterThan(10)
			}
		}
	})

	it('no dialog hides NcDialog or NcModal name with its own CSS', () => {
		const offenders = dialogs.filter((file) => {
			if (EXEMPT.has(path.basename(file))) {
				return false
			}
			return /\.(modal-header__name|dialog__name)[^{]*\{[^}]*display:\s*none/.test(parts(file).style)
		}).map((file) => path.relative(src, file))
		expect(offenders).toEqual([])
	})
})
