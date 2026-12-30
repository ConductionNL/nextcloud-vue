/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * dialog-shell 2.3: the nine manifest edit dialogs render on the shell
 * (CnDialog, REQ-DG-027). An "Add …" action is tertiary, at the start of the
 * footer, and the Done button's loading icon has an accessible name
 * (REQ-DG-025). Read from the component source.
 *
 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-027-every-library-dialog-adopts-the-shell
 */
const fs = require('fs')
const path = require('path')

const dir = path.join(__dirname, '../../src/dialogs')
const files = fs.readdirSync(dir).filter((f) => /^CnEdit\w+Modal\.vue$/.test(f))

function template(file) {
	const text = fs.readFileSync(path.join(dir, file), 'utf8')
	return text.slice(0, text.indexOf('<script')).replace(/<!--[\s\S]*?-->/g, '')
}

function footer(file) {
	const tpl = template(file)
	return tpl.slice(tpl.indexOf('<template #actions>'))
}

describe('dialog-shell 2.3: the CnEdit*Modal dialogs on the shell', () => {
	it('finds the nine edit dialogs', () => {
		expect(files).toHaveLength(9)
	})

	it.each(files)('%s renders through CnDialog', (file) => {
		const tpl = template(file)
		expect(tpl).toContain('<CnDialog')
		expect(tpl).not.toMatch(/<Nc(Dialog|Modal)\b/)
	})

	it.each(files)('%s: an add action sits in the tertiary block before the primary', (file) => {
		const f = footer(file)
		const add = f.indexOf('@click="add"')
		if (add < 0) {
			return
		}
		const tertiary = f.indexOf('cn-dialog__tertiary')
		expect(tertiary).toBeGreaterThan(-1)
		expect(tertiary).toBeLessThan(add)
		expect(f.indexOf('</div>')).toBeGreaterThan(add)
		expect(f.indexOf('</div>')).toBeLessThan(f.indexOf('variant="primary"'))
	})

	it.each(files)('%s: a loading icon in the footer has an accessible name', (file) => {
		for (const tag of footer(file).match(/<NcLoadingIcon[^>]*>/g) || []) {
			expect(tag).toContain(':name=')
		}
	})
})
