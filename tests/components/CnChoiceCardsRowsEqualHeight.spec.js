/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Rows side by side are as high as the tallest (DqZaakSamenwerken r32:
 * "Delen" 60 high beside "Overdragen" 76).
 *
 * @spec openspec/specs/choice-cards/spec.md
 */
import fs from 'fs'
import path from 'path'

const sfc = fs.readFileSync(path.join(__dirname, '../../src/components/CnChoiceCards/CnChoiceCards.vue'), 'utf8')

function rule(selector) {
	const at = sfc.indexOf('\n' + selector + ' {')
	return at < 0 ? '' : sfc.slice(at, sfc.indexOf('}', at))
}

describe('CnChoiceCards rows side by side', () => {
	it('lets a row fill its cell', () => {
		expect(rule('.cn-choice-cards__cell:not(.cn-choice-cards__cell--with-details) > .cn-choice-cards__row')).toContain('flex-grow: 1')
	})

	it('keeps the cell a column, so the row grows in height', () => {
		expect(rule('.cn-choice-cards__cell')).toContain('flex-direction: column')
	})
})

describe('CnChoiceCards cards with actions under them (#2806)', () => {
	it('puts cards and actions on rows of their own, so the cards of one row share a height', () => {
		const cell = rule('.cn-choice-cards__grid--actions .cn-choice-cards__cell')
		expect(cell).toContain('grid-template-rows: subgrid')
		expect(cell).toContain('grid-row: span 2')
		expect(rule('.cn-choice-cards__option')).toContain('flex-direction: column')
		expect(rule('.cn-choice-cards__option :deep(.cn-choice-cards__card)')).toContain('flex: 1 1 auto')
	})

	it('marks the grid only when options have actions', () => {
		const { mount } = require('@vue/test-utils')
		const CnChoiceCards = require('../../src/components/CnChoiceCards/CnChoiceCards.vue').default
		const options = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]
		const plain = mount(CnChoiceCards, { props: { options, modelValue: 'a' } })
		expect(plain.find('.cn-choice-cards__grid').classes()).not.toContain('cn-choice-cards__grid--actions')
		const withActions = mount(CnChoiceCards, { props: { options, modelValue: 'a' }, slots: { 'option-actions': '<button>Load</button>' } })
		expect(withActions.find('.cn-choice-cards__grid').classes()).toContain('cn-choice-cards__grid--actions')
	})
})
