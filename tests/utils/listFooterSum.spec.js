/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `content.footerSum`: the sum and the weighted sum of a list's rows.
 *
 * @spec openspec/changes/object-list-totals-next-step-links/specs/object-list/spec.md
 */
import { footerSumLine, hasFooterSum, rowWeight, sumRows } from '../../src/utils/listFooterSum.js'

const pipeline = {
	stages: [
		{ name: 'Aanvraag ontvangen', probability: 10 },
		{ name: 'Intake', probability: 30 },
		{ name: 'Offerte', probability: 50 },
		{ name: 'Akkoord en inrichting', probability: 90 },
	],
}
const leads = [
	{ title: 'Decidiq', value: 24000, stage: 'Offerte', currency: 'EUR', pipeline },
	{ title: 'Learniq', value: 18500, stage: 'Intake', currency: 'EUR', pipeline },
	{ title: 'Filinq', value: 9800, stage: 'Aanvraag ontvangen', currency: 'EUR', pipeline },
	{ title: 'Dossiq', value: 6400, stage: 'Akkoord en inrichting', currency: 'EUR', pipeline },
]
const stageWeight = { path: 'pipeline.stages', match: { name: 'stage' }, field: 'probability', fallback: 'probability' }

describe('listFooterSum', () => {
	it('needs a field', () => {
		expect(hasFooterSum({ field: 'value' })).toBe(true)
		expect(hasFooterSum({})).toBe(false)
		expect(hasFooterSum(null)).toBe(false)
	})

	it('reads the weight of the row\'s stage in its inlined pipeline', () => {
		expect(rowWeight(leads[0], stageWeight)).toBe(0.5)
		expect(rowWeight(leads[3], stageWeight)).toBe(0.9)
	})

	it('falls back to the row\'s own field when the relation holds no match', () => {
		expect(rowWeight({ stage: 'Onbekend', probability: 40, pipeline }, stageWeight)).toBe(0.4)
		expect(rowWeight({ stage: 'Offerte', pipeline: 'uuid-not-inlined', probability: 20 }, stageWeight)).toBe(0.2)
		expect(rowWeight({ stage: 'Onbekend' }, stageWeight)).toBe(0)
	})

	it('reads a weight off the row itself, scaled', () => {
		expect(rowWeight({ chance: 0.25 }, { field: 'chance', scale: 1 })).toBe(0.25)
		expect(rowWeight({ probability: 75 }, { field: 'probability' })).toBe(0.75)
	})

	it('sums the value and the value times the weight, skipping rows without a value', () => {
		const result = sumRows([...leads, { title: 'zonder waarde', stage: 'Intake', pipeline }], { field: 'value', weight: stageWeight })
		expect(result.sum).toBe(58700)
		expect(result.weighted).toBeCloseTo(24290)
		expect(sumRows(leads, { field: 'value' }).weighted).toBeNull()
	})

	it('writes the line in the reader\'s money, rounded to the step', () => {
		const line = footerSumLine(leads, { field: 'value', currency: 'EUR', round: 100, weight: stageWeight }, 'Open: {sum} · gewogen {weighted}')
		expect(line).toMatch(/^Open: .*58.?700 · gewogen .*24.?300$/)
		expect(line).toContain('€')
	})

	it('reads the plain sum without a text, and nothing without rows', () => {
		expect(footerSumLine(leads, { field: 'value', currency: 'EUR' }, '')).toMatch(/58.?700/)
		expect(footerSumLine([], { field: 'value' }, 'Open: {sum}')).toBe('')
	})
})
