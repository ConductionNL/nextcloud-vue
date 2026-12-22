/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * dossiq#6337: an `optionIcons` icon sits on the option's line beside its
 * name, in the open list and in the selected value, like a swatch does. An
 * MDI icon is a flex box in Nextcloud's CSS, so without its own inline rule it
 * took a line of its own above the name.
 */
const fs = require('fs')
const path = require('path')

const source = fs.readFileSync(path.join(__dirname, '../../src/components/CnFormDialog/CnFormDialog.vue'), 'utf8')

describe('CnFormDialog option icons', () => {
	it('marks the icon in both the option and the selected value', () => {
		const icons = source.match(/<CnIcon v-else-if="optionIcon\(field, optionProps\)"[^>]*>/g) || []
		expect(icons).toHaveLength(2)
		for (const tag of icons) {
			expect(tag).toContain('class="cn-form-dialog__option-icon"')
		}
	})

	it('draws the icon inline inside an option', () => {
		const rule = source.match(/\.cn-form-dialog__option \.cn-form-dialog__option-icon \{([^}]*)\}/)
		expect(rule).not.toBeNull()
		expect(rule[1]).toContain('display: inline-flex')
		expect(rule[1]).toContain('vertical-align: middle')
	})
})
