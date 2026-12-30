/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A fact's note reads under its value: on DqCaseTypeFields' Formulieren en
 * ontvangst card the note was an inline span and ran on after the value
 * ("Geen formulier gekoppeldEen ingevuld formulier ...").
 *
 * @spec openspec/specs/facts-widget/spec.md#requirement-tiles-can-show-figures-with-a-note-and-a-tone
 */
const fs = require('fs')
const path = require('path')

const source = fs.readFileSync(path.resolve(__dirname, '../../src/components/CnFactsWidget/CnFactsWidget.vue'), 'utf8')
const style = source.slice(source.indexOf('<style'))

describe('CnFactsWidget value note', () => {
	it('is a block under the value', () => {
		expect(style).toMatch(/\.cn-facts-widget__value-note \{\s*display: block;/)
	})
})
