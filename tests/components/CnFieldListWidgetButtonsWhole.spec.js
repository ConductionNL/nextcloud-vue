/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A field-list row's buttons keep their label whole: on DqCaseType's Varianten
 * card a row with a long description cut 'Verwijderen' to 'Verwij...', because
 * NcButton shrank as a flex item beside the name. The name and its meta shrink
 * first; the buttons do not.
 *
 * @spec openspec/specs/field-list/spec.md#requirement-a-field-list-adds-and-removes-entries
 */
const fs = require('fs')
const path = require('path')

const source = fs.readFileSync(path.resolve(__dirname, '../../src/components/CnFieldListWidget/CnFieldListWidget.vue'), 'utf8')
const style = source.slice(source.indexOf('<style'))

describe('CnFieldListWidget row buttons', () => {
	it('do not shrink beside the name', () => {
		expect(style).toMatch(/\.cn-field-list-widget__line > \.button-vue \{\s*flex: 0 0 auto;\s*\}/)
	})

	it('leave the name the room to shrink', () => {
		expect(style).toMatch(/\.cn-field-list-widget__main \{[^}]*flex: 1 1 auto;[^}]*min-width: 0;/)
	})
})
