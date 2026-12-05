/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `{n|words:...}` in a template: a small number as a word, the words in the
 * template (board DqTender "Twee van de drie beoordelaars hebben hun scores ingevuld").
 *
 * @spec openspec/changes/template-number-words/specs/record-widgets/spec.md#requirement-a-template-can-write-a-small-number-as-a-word
 */
import { fillTemplate } from '../../src/utils/fillTemplate.js'

const CAPITAL = 'Nul:Eén:Twee:Drie:Vier'
const LOWER = 'nul:één:twee:drie:vier'

describe('fillTemplate words', () => {
	it('writes each number as the word at its place, from 0', () => {
		const template = `{done|words:${CAPITAL}} van de {expected|words:${LOWER}} beoordelaars`
		expect(fillTemplate(template, { done: 2, expected: 3 })).toBe('Twee van de drie beoordelaars')
		expect(fillTemplate(template, { done: 0, expected: 1 })).toBe('Nul van de één beoordelaars')
		expect(fillTemplate(template, { done: '3', expected: '4' })).toBe('Drie van de vier beoordelaars')
	})

	it('writes digits past the list, for a fraction and for a negative number', () => {
		expect(fillTemplate(`{n|words:${LOWER}} items`, { n: 12 })).toBe('12 items')
		expect(fillTemplate(`{n|words:${LOWER}} items`, { n: 1.5 })).toBe('1.5 items')
		expect(fillTemplate(`{n|words:${LOWER}} items`, { n: -1 })).toBe('-1 items')
	})

	it('empties the template while the number is missing', () => {
		expect(fillTemplate(`{n|words:${LOWER}} items`, {})).toBe('')
	})
})
