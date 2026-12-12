/**
 * Since Nextcloud 34 `--color-error` is the pale error background tint
 * (#FFE7E7 light, #552121 dark); the strong red is `--color-element-error`.
 * A border, edge or tint mixed from `--color-error` therefore all but
 * disappears (#2208). These rules take the strong red, with `--color-error`
 * as the fallback for an older Nextcloud where that is still the red.
 */
const fs = require('fs')
const path = require('path')

const read = (file) => fs.readFileSync(path.join(__dirname, '../../src/css', file), 'utf8')
const STRONG = 'var(--color-element-error, var(--color-error))'

describe('error borders and tints use the strong error red (#2208)', () => {
	it('the invalid field border, its group edge and the error summary', () => {
		const css = read('form-field.css')
		expect(css).not.toMatch(/solid var\(--color-error\);/)
		expect(css.split(`solid ${STRONG};`).length - 1).toBe(3)
	})

	it('the board look mixes no tint or edge from the bare --color-error', () => {
		const css = read('look-board.css')
		expect(css).not.toMatch(/color-mix\(in srgb, var\(--color-error\) /)
		expect(css).not.toMatch(/border: 1px solid var\(--color-error\);/)
	})

	it('the board dialog danger fill mixes from the strong red', () => {
		expect(read('dialog.css')).toContain(`--cn-dialog-danger: color-mix(in srgb, ${STRONG} 80%, #000)`)
	})
})
