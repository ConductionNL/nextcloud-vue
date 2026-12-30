/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The dialog's one scroll area (dialog-shell REQ-DG-024): the shell caps the
 * container at the viewport minus 32px, the container does not scroll, the
 * body does, the footer keeps its height. Library content inside a dialog
 * body sets no `max-height` with its own scroll, except fixed-height lists
 * marked `@dialog-shell fixed-height list`. Read from the stylesheet text.
 *
 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-024-the-body-is-the-dialogs-one-scroll-area
 */
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '../..')
const raw = fs.readFileSync(path.join(root, 'src/css/dialog.css'), 'utf8')
const css = raw.replace(/\/\*[\s\S]*?\*\//g, '')

function rule(selector) {
	const at = css.indexOf(selector + ' {')
	return at < 0 ? '' : css.slice(at, css.indexOf('}', at))
}

describe('dialog.css: one scroll area', () => {
	it('caps the shell container at the viewport minus 32px', () => {
		expect(rule('.modal-mask.cn-dialog--shell:not(.cn-dialog-board) .modal-wrapper:not(.modal-wrapper--full) > .modal-container'))
			.toMatch(/max-height: calc\(100d?vh - 32px\)/)
	})

	it('keeps the container from scrolling itself', () => {
		expect(rule('.modal-mask.cn-dialog--shell .modal-wrapper .modal-container')).toContain('overflow: hidden')
	})

	it('scrolls the body and keeps the footer at its height', () => {
		expect(rule('.cn-dialog--shell .dialog .dialog__content')).toContain('overflow-y: auto')
		expect(rule('.cn-dialog--shell .dialog .dialog__content')).toContain('min-height: 0')
		expect(rule('.cn-dialog--shell .dialog .dialog__actions')).toContain('flex: none')
	})

	it('sets no overflow on body descendants in the dialog styles', () => {
		const offenders = css.split('}').filter((block) => {
			const [selector = '', body = ''] = block.split('{')
			return /\.dialog__content\s+\S/.test(selector)
				&& /max-height:\s*(?!none)/.test(body)
				&& /overflow(-y)?:\s*(auto|scroll)/.test(body)
		})
		expect(offenders).toEqual([])
	})
})

describe('dialog bodies: no second scroll area', () => {
	const files = [
		'src/dialogs/CnPageConfigModal.vue',
		'src/components/CnMassActionDialog/CnMassActionDialog.vue',
		'src/components/CnMassCopyDialog/CnMassCopyDialog.vue',
		'src/components/CnUserSettingsDialog/CnUserSettingsDialog.vue',
	]

	it.each(files)('%s: a max-height with its own scroll is a marked fixed-height list', (file) => {
		const text = fs.readFileSync(path.join(root, file), 'utf8')
		const style = text.slice(text.indexOf('<style'))
		const blocks = style.split('}')
		blocks.forEach((block, index) => {
			if (/max-height:\s*(?!none)[^;]+;/.test(block) && /overflow(-y)?:\s*(auto|scroll)/.test(block)) {
				const before = (blocks[index - 1] || '') + block.slice(0, block.indexOf('{'))
				expect(before).toContain('@dialog-shell fixed-height list')
			}
		})
	})
})
