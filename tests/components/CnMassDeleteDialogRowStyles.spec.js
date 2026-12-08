/**
 * CnMassDeleteDialog extends CnMassActionDialog; Vue 3 does not carry a
 * scoped-style id across `extends`, so the row styles must be unscoped to
 * reach the delete dialog's rows (dossiq#5824).
 */
const fs = require('fs')
const path = require('path')

const sfc = fs.readFileSync(path.join(__dirname, '../../src/components/CnMassActionDialog/CnMassActionDialog.vue'), 'utf8')
const deleteSfc = fs.readFileSync(path.join(__dirname, '../../src/components/CnMassDeleteDialog/CnMassDeleteDialog.vue'), 'utf8')

describe('CnMassActionDialog row styles', () => {
	it('the delete dialog still inherits its template by extends', () => {
		expect(deleteSfc).toMatch(/extends:\s*CnMassActionDialog/)
	})

	it('keeps the list and row rules in an unscoped style block', () => {
		const block = sfc.match(/<style( scoped)?>([\s\S]*?)<\/style>/)
		expect(block).not.toBeNull()
		expect(block[1]).toBeUndefined()
		for (const selector of ['.cn-mass-delete__list', '.cn-mass-delete__item', '.cn-mass-delete__item-name', '.cn-mass-delete__empty']) {
			expect(block[2]).toContain(`${selector} {`)
		}
	})
})
