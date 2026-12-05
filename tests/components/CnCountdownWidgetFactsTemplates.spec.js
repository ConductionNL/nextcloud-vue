/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnCountdownWidget facts rows that write a sentence: board DqComplaints draws
 * the complaint's Termijn card with "Wettelijk: 6 weken, tot 24 nov",
 * "Verdaging: mogelijk met 4 weken, nog niet gebruikt" and the
 * acknowledgement row, none of which is one property of the case.
 *
 * @spec openspec/changes/countdown-facts-templates/specs/countdown-facts-templates/spec.md
 */
import { mount } from '@vue/test-utils'
import CnCountdownWidget from '../../src/components/CnCountdownWidget/CnCountdownWidget.vue'

function daysFromToday(offset) {
	const d = new Date()
	d.setDate(d.getDate() + offset)
	d.setHours(12, 0, 0, 0)
	return d.toISOString()
}

const FACTS = [
	{ label: 'Statutory', text: '{statutoryTerm|termDuration}, until {statutoryDeadline|date}' },
	{
		label: 'Extension',
		cases: [
			{ when: { field: 'extensionCount', op: 'gt', value: 0 }, text: 'Used, {statutoryExtension|termDuration}' },
		],
		text: 'Possible by {statutoryExtension|termDuration}, not used yet',
	},
	{ label: 'Acknowledgement', text: ['Sent {acknowledgementDuty.sentAt|date}', 'Not sent yet'], visibleWhen: { field: 'caseTypeIdentifier', value: 'klacht-behandeling' } },
	{ label: 'Team', field: 'team' },
]

function tile(record, provide = {}) {
	return mount(CnCountdownWidget, {
		props: { content: { field: 'deadline', facts: FACTS }, objectData: record },
		global: { provide },
	})
}

const rows = (w) => w.findAll('[data-testid="cn-countdown-facts"] dt').map((dt, i) => [dt.text(), w.findAll('[data-testid="cn-countdown-facts"] dd')[i].text()])

describe('CnCountdownWidget facts that write a sentence', () => {
	const complaint = {
		id: 'case-1',
		deadline: daysFromToday(20),
		statutoryTerm: 'P42D',
		statutoryExtension: 'P28D',
		statutoryDeadline: daysFromToday(20),
		extensionCount: 0,
		caseTypeIdentifier: 'klacht-behandeling',
		team: 'Klachten',
	}

	it('fills a template from the record, the term in words', () => {
		const [statutory] = rows(tile(complaint))
		expect(statutory[0]).toBe('Statutory')
		expect(statutory[1]).toMatch(/^6 weeks, until .+/)
	})

	it('writes the text of the first case that holds, else its own text', () => {
		expect(rows(tile(complaint))[1]).toEqual(['Extension', 'Possible by 4 weeks, not used yet'])
		expect(rows(tile({ ...complaint, extensionCount: 1 }))[1]).toEqual(['Extension', 'Used, 4 weeks'])
	})

	it('takes the first candidate that fills', () => {
		expect(rows(tile(complaint))[2]).toEqual(['Acknowledgement', 'Not sent yet'])
		const sent = rows(tile({ ...complaint, acknowledgementDuty: { sentAt: daysFromToday(-2) } }))[2]
		expect(sent[1]).toMatch(/^Sent .+/)
	})

	it('leaves a row out where its visibleWhen does not hold, and keeps the field rows', () => {
		const permit = { ...complaint, caseTypeIdentifier: 'omgevingsvergunning' }
		expect(rows(tile(permit)).map(([label]) => label)).toEqual(['Statutory', 'Extension', 'Team'])
	})

	it('leaves out a row whose template cannot fill', () => {
		const bare = { id: 'case-2', deadline: daysFromToday(5), team: 'Klachten' }
		expect(rows(tile(bare)).map(([label]) => label)).toEqual(['Team'])
	})

	it('reads the host formatters when a page provides them', () => {
		const w = tile(complaint, { cnFormatters: { termDuration: () => 'zes weken' } })
		expect(rows(w)[0][1]).toMatch(/^zes weken, until /)
	})
})
